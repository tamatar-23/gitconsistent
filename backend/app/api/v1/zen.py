from datetime import datetime, timezone
import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import AsyncSessionLocal, get_db
from app.core.security import get_current_user
from app.models import User, ZenMessage, ZenSession
from app.schemas import ZenMessageIn, ZenSessionCreateIn, ZenSessionOut, ZenSessionUpdateIn
from app.services.ai_provider import clean_editorial_prose, stream_chat_tokens
from app.services.zen_therapist import (
    build_deterministic_zen_reply,
    build_zen_system_prompt,
    detect_crisis_signal,
    gather_user_context,
)

router = APIRouter(prefix="/zen", tags=["zen"])


@router.get("/sessions", response_model=list[ZenSessionOut])
async def list_sessions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ZenSession)
        .options(selectinload(ZenSession.messages))
        .where(ZenSession.user_id == user.id)
        .order_by(desc(ZenSession.updated_at))
        .limit(30)
    )
    return [ZenSessionOut.model_validate(s) for s in res.scalars().all()]


@router.post("/sessions", response_model=ZenSessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: ZenSessionCreateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = ZenSession(
        user_id=user.id,
        title=payload.title.strip() or "New conversation",
        stance=payload.stance,
        use_context_memory=payload.use_context_memory,
    )
    db.add(session)
    await db.commit()
    res = await db.execute(
        select(ZenSession).options(selectinload(ZenSession.messages)).where(ZenSession.id == session.id)
    )
    return ZenSessionOut.model_validate(res.scalar_one())


@router.patch("/sessions/{session_id}", response_model=ZenSessionOut)
async def update_session(
    session_id: uuid.UUID,
    payload: ZenSessionUpdateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ZenSession)
        .options(selectinload(ZenSession.messages))
        .where(ZenSession.id == session_id, ZenSession.user_id == user.id)
    )
    session = res.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Zen session not found.")
    if payload.stance is not None:
        session.stance = payload.stance
    if payload.use_context_memory is not None:
        session.use_context_memory = payload.use_context_memory
    session.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(session)
    return ZenSessionOut.model_validate(session)


@router.post("/sessions/{session_id}/stream")
async def stream_zen_message(
    session_id: uuid.UUID,
    payload: ZenMessageIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ZenSession)
        .options(selectinload(ZenSession.messages))
        .where(ZenSession.id == session_id, ZenSession.user_id == user.id)
    )
    session = res.scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Zen session not found.")

    user_text = payload.content.strip()
    user_msg = ZenMessage(session_id=session.id, role="user", content=user_text, context_citations=[])
    db.add(user_msg)
    if session.title in ("Quiet session", "New conversation") and len(session.messages) == 0:
        session.title = user_text[:56]
    session.updated_at = datetime.now(timezone.utc)
    await db.commit()

    context_block = ""
    citations = []
    if session.use_context_memory:
        context_block, citations = await gather_user_context(db, user.id, user_text)

    history = [
        {"role": m.role, "content": m.content}
        for m in session.messages[-10:]
    ] + [{"role": "user", "content": user_text}]

    crisis_detected = detect_crisis_signal(user_text)
    sys_prompt = build_zen_system_prompt(session.stance, context_block)
    fallback_text = build_deterministic_zen_reply(session.stance, user_text, citations)

    async def event_generator():
        meta = {
            "type": "meta",
            "citations": citations,
            "crisis_support": crisis_detected,
        }
        yield f"data: {json.dumps(meta)}\n\n"

        collected: list[str] = []
        if crisis_detected:
            safety_note = (
                "It sounds like you are carrying intense pain right now. You do not have to hold that alone: "
                "please reach out to a local crisis helpline (such as 988 in the US/Canada, 111 in the UK, "
                "or Tele-MANAS 14416 in India) or someone you trust nearby right now.\n\n"
            )
            collected.append(safety_note)
            yield f"data: {json.dumps({'type': 'delta', 'delta': safety_note})}\n\n"

        async for token in stream_chat_tokens(sys_prompt, history, fallback_text):
            collected.append(token)
            yield f"data: {json.dumps({'type': 'delta', 'delta': token})}\n\n"

        final_content = clean_editorial_prose("".join(collected))
        async with AsyncSession(bind=db.bind, expire_on_commit=False) as write_db:
            assistant_msg = ZenMessage(
                session_id=session_id,
                role="assistant",
                content=final_content,
                context_citations=citations,
            )
            write_db.add(assistant_msg)
            await write_db.commit()
            await write_db.refresh(assistant_msg)
            yield f"data: {json.dumps({'type': 'done', 'message_id': str(assistant_msg.id)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
