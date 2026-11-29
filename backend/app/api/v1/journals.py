from datetime import date
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.data.feelings_64 import FEELINGS_BY_SLUG
from app.models import FeelingLog, JournalEntry, User
from app.schemas import JournalCreateIn, JournalEntryOut
from app.services.ai_provider import analyze_journal_prose, transcribe_audio_bytes
from app.services.embeddings import compute_text_embedding, cosine_similarity

router = APIRouter(prefix="/journals", tags=["journals"])


@router.get("/prompts")
async def get_contextual_prompts(
    feeling_slug: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    spec = FEELINGS_BY_SLUG.get(feeling_slug) if feeling_slug else None
    if spec is None:
        res = await db.execute(
            select(FeelingLog)
            .where(FeelingLog.user_id == user.id)
            .order_by(desc(FeelingLog.recorded_at))
            .limit(1)
        )
        latest = res.scalar_one_or_none()
        if latest is not None:
            spec = FEELINGS_BY_SLUG.get(latest.slug)

    if spec is None:
        spec = FEELINGS_BY_SLUG["focused"]

    return {
        "feeling_slug": spec["slug"],
        "feeling_label": spec["label"],
        "quadrant": spec["quadrant"],
        "energy": spec["energy"],
        "pleasantness": spec["pleasantness"],
        "prompts": [
            {"lens": "Stoic Clarity", "prompt": spec["stoic_prompt"]},
            {"lens": "Shadow Inquiry", "prompt": spec["shadow_prompt"]},
            {
                "lens": "Gratitude & Grounding",
                "prompt": "Name one ordinary moment from today you would miss if it vanished tomorrow.",
            },
        ],
    }


@router.get("", response_model=list[JournalEntryOut])
async def list_journals(
    q: str | None = Query(default=None, description="Semantic or keyword search"),
    limit: int = Query(default=30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalEntry)
        .where(JournalEntry.user_id == user.id)
        .order_by(desc(JournalEntry.entry_date), desc(JournalEntry.entry_seq))
        .limit(100)
    )
    entries = list(res.scalars().all())
    if q and q.strip():
        q_vec = compute_text_embedding(q)
        needle = q.strip().lower()
        scored = sorted(
            entries,
            key=lambda e: (
                cosine_similarity(q_vec, e.embedding)
                + (0.35 if needle in f"{e.title} {e.body_markdown}".lower() else 0.0)
            ),
            reverse=True,
        )
        entries = scored[:limit]
    else:
        entries = entries[:limit]
    return [JournalEntryOut.model_validate(e) for e in entries]


@router.post("", response_model=JournalEntryOut, status_code=status.HTTP_201_CREATED)
async def create_journal(
    payload: JournalCreateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_date = payload.entry_date or date.today()
    seq_res = await db.execute(
        select(func.coalesce(func.max(JournalEntry.entry_seq), 0)).where(
            JournalEntry.user_id == user.id,
            JournalEntry.entry_date == target_date,
        )
    )
    next_seq = int(seq_res.scalar_one() or 0) + 1

    valence, arousal, reflection = await analyze_journal_prose(payload.title, payload.body_markdown)
    auto_title = payload.title.strip()
    if not auto_title:
        auto_title = f"{reflection.get('mood_label', 'Daily')} reflection #{next_seq}"

    entry = JournalEntry(
        user_id=user.id,
        entry_date=target_date,
        entry_seq=next_seq,
        title=auto_title[:200],
        body_markdown=payload.body_markdown.strip(),
        prompt_used=payload.prompt_used,
        source_mode=payload.source_mode,
        sentiment_score=valence,
        arousal_score=arousal,
        ai_reflection=reflection,
        embedding=compute_text_embedding(f"{auto_title}\n{payload.body_markdown}"),
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return JournalEntryOut.model_validate(entry)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_journal(
    entry_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(JournalEntry).where(JournalEntry.id == entry_id, JournalEntry.user_id == user.id)
    )
    entry = res.scalar_one_or_none()
    if entry is None:
        raise HTTPException(status_code=404, detail="Journal entry not found.")
    await db.delete(entry)
    await db.commit()


@router.post("/transcribe")
async def transcribe_voice_note(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    raw = await file.read()
    text = await transcribe_audio_bytes(
        filename=file.filename or "recording.webm",
        data=raw,
        content_type=file.content_type or "audio/webm",
    )
    return {
        "text": text,
        "provider": "groq_whisper" if text else "browser_speech_fallback",
    }
