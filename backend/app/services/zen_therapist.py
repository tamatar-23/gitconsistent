"""Adaptive therapeutic Zen SSE orchestration with pgvector journal recall and safety guardrails."""

from datetime import date, timedelta
from typing import Any
import uuid

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import FeelingLog, Habit, HabitLog, JournalEntry, PhysicalDaily
from app.services.embeddings import compute_text_embedding, cosine_similarity

ADAPTIVE_GUIDANCE = (
    "Adapt your response naturally to what the person needs right now without naming clinical frameworks:\n"
    "- When they are venting or carrying heavy emotion, lead with warm active listening before offering advice.\n"
    "- When they are stuck in all-or-nothing self-criticism (such as feeling a missed habit ruined the week), "
    "reality-check that thought gently against their actual habit and journal history.\n"
    "- When they feel overwhelmed or scattered, help separate what is inside their control today and narrow down "
    "to one calm, concrete next step.\n"
    "- When they sound physically tense or anxious, invite a slow breath first."
)

CRISIS_PATTERNS = (
    "kill myself",
    "end my life",
    "suicide",
    "want to die",
    "hurt myself",
    "self harm",
)


def detect_crisis_signal(text: str) -> bool:
    lower = (text or "").lower()
    return any(pat in lower for pat in CRISIS_PATTERNS)


async def gather_user_context(
    db: AsyncSession,
    user_id: uuid.UUID,
    query_text: str,
) -> tuple[str, list[dict[str, Any]]]:
    today = date.today()
    week_ago = today - timedelta(days=7)
    citations: list[dict[str, Any]] = []
    lines: list[str] = []

    f_res = await db.execute(
        select(FeelingLog)
        .where(FeelingLog.user_id == user_id)
        .order_by(desc(FeelingLog.recorded_at))
        .limit(4)
    )
    feelings = list(f_res.scalars().all())
    if feelings:
        latest_f = feelings[0]
        lines.append(
            f"Recent mood check-in: {latest_f.label} "
            f"(E:{latest_f.energy:+d}, P:{latest_f.pleasantness:+d}, triggers: {', '.join(latest_f.triggers) or 'none'})."
        )
        citations.append(
            {"kind": "feeling", "label": f"Mood: {latest_f.label}"}
        )

    h_res = await db.execute(select(Habit).where(Habit.user_id == user_id, Habit.archived.is_(False)))
    active_habits = list(h_res.scalars().all())
    if active_habits:
        hl_res = await db.execute(
            select(HabitLog).where(
                HabitLog.user_id == user_id,
                HabitLog.log_date >= week_ago,
                HabitLog.completed.is_(True),
            )
        )
        completed_7d = len(hl_res.scalars().all())
        denom = max(1, len(active_habits) * 7)
        pct = min(100, round((completed_7d / denom) * 100))
        lines.append(f"Active habits ({len(active_habits)}): {pct}% completed over the past 7 days.")
        citations.append({"kind": "habits", "label": f"7d habits {pct}%"})

    p_res = await db.execute(
        select(PhysicalDaily)
        .where(PhysicalDaily.user_id == user_id, PhysicalDaily.metric_date >= week_ago)
        .order_by(desc(PhysicalDaily.metric_date))
    )
    phys_rows = [r for r in p_res.scalars().all() if r.calories_consumed > 0]
    if phys_rows:
        avg_kcal = int(sum(r.calories_consumed for r in phys_rows) / len(phys_rows))
        lines.append(f"7d average meal intake: {avg_kcal:,} kcal/day (goal {phys_rows[0].calorie_goal:,} kcal).")
        citations.append({"kind": "nutrition", "label": f"Avg {avg_kcal:,} kcal/d"})

    j_res = await db.execute(
        select(JournalEntry)
        .where(JournalEntry.user_id == user_id)
        .order_by(desc(JournalEntry.entry_date))
        .limit(25)
    )
    journals = list(j_res.scalars().all())
    if journals:
        q_vec = compute_text_embedding(query_text)
        scored = sorted(
            journals,
            key=lambda j: cosine_similarity(q_vec, j.embedding),
            reverse=True,
        )[:2]
        for j in scored:
            snippet = j.body_markdown[:180].replace("\n", " ")
            lines.append(f"Journal ({j.entry_date.isoformat()} - {j.title or 'Untitled'}): {snippet}")
            citations.append({"kind": "journal", "label": f"Journal {j.entry_date.isoformat()}"})

    return "\n".join(lines), citations


def build_zen_system_prompt(stance: str, context_block: str) -> str:
    base = (
        "You are Zen inside gitConsistent: a calm, grounded, thoughtful companion for reflection and mental clarity.\n"
        f"{ADAPTIVE_GUIDANCE}\n"
        "Writing rules:\n"
        "1. Write in clear, natural, everyday English (2 to 3 short paragraphs, under 160 words unless asked for more).\n"
        "2. Never output em dashes or en dashes. Use commas, colons, or periods.\n"
        "3. Avoid robotic therapy clichés, buzzwords, or over-the-top praise.\n"
        "4. End with one clear, helpful question or gentle next step."
    )
    if context_block:
        base += f"\n\nUser context (reference naturally only when relevant):\n{context_block}"
    return base


def build_deterministic_zen_reply(stance: str, user_message: str, citations: list[dict[str, Any]]) -> str:
    lower = user_message.lower()
    cite_hint = ""
    if citations:
        labels = ", ".join(c["label"] for c in citations[:2])
        cite_hint = f" Looking at your recent notes ({labels}), you have been showing up consistently even on full days."

    if any(w in lower for w in ("miss", "ruin", "fail", "streak", "guilt", "behind")):
        return (
            f"Missing one day can make it feel like the whole week slipped, even when that is not true.{cite_hint} "
            "Consistency comes from returning the next morning without turning a busy day into a judgment on yourself.\n\n"
            "What is one small habit you can keep easy and doable tomorrow morning?"
        )
    if any(w in lower for w in ("anxious", "racing", "tense", "overwhelm", "scatter", "stress")):
        return (
            f"When too many tabs are open in your head at once, everything feels equally urgent.{cite_hint} "
            "Take one slow breath, drop your shoulders, and set aside everything that does not need to happen tonight.\n\n"
            "Which single task, if finished calmly, would let you close the day feeling lighter?"
        )
    return (
        f"Thank you for putting that into plain words.{cite_hint} "
        "Naming what is weighing on you clearly is usually half the work of untangling it.\n\n"
        "When you look at the rest of today, what feels most important to protect time for?"
    )
