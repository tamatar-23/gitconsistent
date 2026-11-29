"""Deterministic Cross-Pillar Correlation Engine (Habits, Calories/Macros, Journal & 64-Feelings)."""

from collections import Counter, defaultdict
from datetime import date, timedelta
from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import FeelingLog, Habit, HabitLog, JournalEntry, MealLog, PhysicalDaily
from app.services.ai_provider import clean_editorial_prose, complete_json


async def compute_cross_pillar_telemetry(
    db: AsyncSession,
    user_id: uuid.UUID,
    window_type: str = "weekly",
) -> tuple[date, date, dict[str, Any]]:
    days = 7 if window_type == "weekly" else 30
    period_end = date.today()
    period_start = period_end - timedelta(days=days - 1)

    h_res = await db.execute(select(Habit).where(Habit.user_id == user.id if False else Habit.user_id == user_id, Habit.archived.is_(False)))
    habits = list(h_res.scalars().all())
    habit_by_id = {h.id: h.name for h in habits}

    hl_res = await db.execute(
        select(HabitLog).where(
            HabitLog.user_id == user_id,
            HabitLog.log_date >= period_start,
            HabitLog.log_date <= period_end,
            HabitLog.completed.is_(True),
        )
    )
    habit_logs = list(hl_res.scalars().all())

    f_res = await db.execute(select(FeelingLog).where(FeelingLog.user_id == user_id))
    feelings = [f for f in f_res.scalars().all() if period_start <= f.recorded_at.date() <= period_end]

    p_res = await db.execute(
        select(PhysicalDaily).where(
            PhysicalDaily.user_id == user_id,
            PhysicalDaily.metric_date >= period_start,
            PhysicalDaily.metric_date <= period_end,
        )
    )
    phys_rows = list(p_res.scalars().all())
    phys_by_date = {p.metric_date: p for p in phys_rows}

    m_res = await db.execute(
        select(MealLog).where(
            MealLog.user_id == user_id,
            MealLog.meal_date >= period_start,
            MealLog.meal_date <= period_end,
        )
    )
    meal_rows = list(m_res.scalars().all())

    j_res = await db.execute(
        select(JournalEntry).where(
            JournalEntry.user_id == user_id,
            JournalEntry.entry_date >= period_start,
            JournalEntry.entry_date <= period_end,
        )
    )
    journals = list(j_res.scalars().all())
    journal_dates = {j.entry_date for j in journals}

    completions_by_date: dict[date, set[uuid.UUID]] = defaultdict(set)
    per_habit_counts: Counter[str] = Counter()
    for log in habit_logs:
        completions_by_date[log.log_date].add(log.habit_id)
        if log.habit_id in habit_by_id:
            per_habit_counts[habit_by_id[log.habit_id]] += 1

    possible_habit_slots = max(1, len(habits) * days)
    adherence_pct = min(100.0, round((len(habit_logs) / possible_habit_slots) * 100, 1))

    quad_counts: Counter[str] = Counter(f.quadrant for f in feelings)
    total_feelings = max(1, len(feelings))
    quadrant_share = {
        q: round((quad_counts.get(q, 0) / total_feelings) * 100, 1)
        for q in ("high_pleasant", "low_pleasant", "high_unpleasant", "low_unpleasant")
    }

    feelings_by_date: dict[date, list[FeelingLog]] = defaultdict(list)
    for f in feelings:
        feelings_by_date[f.recorded_at.date()].append(f)

    high_habit_pleasant: list[int] = []
    low_habit_pleasant: list[int] = []
    on_target_kcal_pleasant: list[int] = []
    off_target_kcal_pleasant: list[int] = []
    journal_habit_rates: list[float] = []
    non_journal_habit_rates: list[float] = []

    for offset in range(days):
        d = period_start + timedelta(days=offset)
        day_feelings = feelings_by_date.get(d, [])
        day_rate = (len(completions_by_date.get(d, set())) / max(1, len(habits))) * 100.0 if habits else 0.0

        if habits:
            if d in journal_dates:
                journal_habit_rates.append(day_rate)
            else:
                non_journal_habit_rates.append(day_rate)

        if day_feelings:
            pleasant_ratio = int(
                round((sum(1 for x in day_feelings if x.pleasantness > 0) / len(day_feelings)) * 100)
            )
            if day_rate >= 60.0:
                high_habit_pleasant.append(pleasant_ratio)
            else:
                low_habit_pleasant.append(pleasant_ratio)

            p = phys_by_date.get(d)
            if p and p.calories_consumed > 0:
                within_band = abs(p.calories_consumed - p.calorie_goal) <= 250
                if within_band:
                    on_target_kcal_pleasant.append(pleasant_ratio)
                else:
                    off_target_kcal_pleasant.append(pleasant_ratio)

    tracked_kcal_rows = [p for p in phys_rows if p.calories_consumed > 0]
    avg_intake = (
        int(round(sum(p.calories_consumed for p in tracked_kcal_rows) / len(tracked_kcal_rows)))
        if tracked_kcal_rows
        else 0
    )
    avg_goal = (
        int(round(sum(p.calorie_goal for p in phys_rows) / len(phys_rows)))
        if phys_rows
        else 2200
    )
    avg_protein = round(sum(m.protein_g for m in meal_rows) / max(1, len({m.meal_date for m in meal_rows})), 1) if meal_rows else 0.0

    hi_hab_pct = round(sum(high_habit_pleasant) / len(high_habit_pleasant), 1) if high_habit_pleasant else 0.0
    lo_hab_pct = round(sum(low_habit_pleasant) / len(low_habit_pleasant), 1) if low_habit_pleasant else 0.0
    habit_mood_delta = round(hi_hab_pct - lo_hab_pct, 1)

    on_kcal_pct = round(sum(on_target_kcal_pleasant) / len(on_target_kcal_pleasant), 1) if on_target_kcal_pleasant else hi_hab_pct
    off_kcal_pct = round(sum(off_target_kcal_pleasant) / len(off_target_kcal_pleasant), 1) if off_target_kcal_pleasant else lo_hab_pct
    kcal_mood_delta = round(on_kcal_pct - off_kcal_pct, 1)

    j_rate = round(sum(journal_habit_rates) / len(journal_habit_rates), 1) if journal_habit_rates else adherence_pct
    nj_rate = round(sum(non_journal_habit_rates) / len(non_journal_habit_rates), 1) if non_journal_habit_rates else adherence_pct
    journal_delta = round(j_rate - nj_rate, 1)

    top_habit = per_habit_counts.most_common(1)[0][0] if per_habit_counts else "None recorded"
    avg_sentiment = round(sum(j.sentiment_score for j in journals) / len(journals), 2) if journals else 0.0

    telemetry: dict[str, Any] = {
        "window_days": days,
        "habit_adherence_pct": adherence_pct,
        "total_habit_completions": len(habit_logs),
        "top_habit": top_habit,
        "feeling_checkins": len(feelings),
        "quadrant_share": quadrant_share,
        "avg_calories_consumed": avg_intake,
        "calorie_goal": avg_goal,
        "avg_protein_g": avg_protein,
        "meals_logged_count": len(meal_rows),
        "journal_entries_count": len(journals),
        "avg_journal_sentiment": avg_sentiment,
        "correlations": [
            {
                "code": "HABITS_TO_VALENCE",
                "headline": "Habit execution vs pleasant affect",
                "metric": f"{habit_mood_delta:+.1f}% pleasant states",
                "detail": (
                    f"On days completing >= 60% of habits, {hi_hab_pct}% of 64-feeling logs landed in Pleasant quadrants "
                    f"compared with {lo_hab_pct}% on lower-completion days."
                ),
            },
            {
                "code": "NUTRITION_TO_CLARITY",
                "headline": "Caloric balance vs emotional steadiness",
                "metric": f"{kcal_mood_delta:+.1f}% within +/-250 kcal",
                "detail": (
                    f"Days within 250 kcal of your {avg_goal:,} kcal target averaged {on_kcal_pct}% pleasant check-ins "
                    f"versus {off_kcal_pct}% when drifting outside target."
                ),
            },
            {
                "code": "JOURNAL_TO_CONTINUITY",
                "headline": "Reflective writing vs habit follow-through",
                "metric": f"{journal_delta:+.1f}% habit adherence",
                "detail": (
                    f"Days with a written or voice journal reflection averaged {j_rate}% habit completion "
                    f"across {len(journals)} recorded entries (avg sentiment {avg_sentiment:+.2f})."
                ),
            },
        ],
    }
    return period_start, period_end, telemetry


async def synthesize_review_markdown(window_type: str, telemetry: dict[str, Any]) -> str:
    label = "Weekly" if window_type == "weekly" else "Monthly"
    system_prompt = (
        "You are the editorial review analyst for gitConsistent. Write a calm, precise Markdown report "
        "with three sections (`### Executive Synthesis`, `### Cross-Pillar Signals`, `### Next Window Adjustments`). "
        "Focus strictly on habits, 64-feeling quadrants, journal reflections, and calorie/macro nutrition. "
        "Cite the exact numbers provided in the telemetry JSON without inventing metrics. "
        "Never output em dashes or en dashes."
    )
    parsed = await complete_json(
        system_prompt + ' Return JSON: {"markdown": "..."}',
        f"Window: {label}\nTelemetry: {telemetry}",
    )
    if parsed and parsed.get("markdown"):
        return clean_editorial_prose(str(parsed["markdown"]))

    pleasant_total = round(
        telemetry["quadrant_share"]["high_pleasant"] + telemetry["quadrant_share"]["low_pleasant"],
        1,
    )
    c0, c1, c2 = telemetry["correlations"]
    return clean_editorial_prose(
        f"### Executive Synthesis\n\n"
        f"Across this {telemetry['window_days']}-day window, habit adherence held at **{telemetry['habit_adherence_pct']}%** "
        f"({telemetry['total_habit_completions']} logged completions, led by *{telemetry['top_habit']}*). "
        f"Across **{telemetry['feeling_checkins']}** emotional coordinate logs, **{pleasant_total}%** sat in Pleasant quadrants "
        f"while daily nutrition averaged **{telemetry['avg_calories_consumed']:,} kcal** against a "
        f"**{telemetry['calorie_goal']:,} kcal** target.\n\n"
        f"### Cross-Pillar Signals\n\n"
        f"- **Habit Execution & Valence (`{c0['metric']}`)**: {c0['detail']}\n"
        f"- **Caloric Balance & Steadiness (`{c1['metric']}`)**: {c1['detail']}\n"
        f"- **Reflective Writing (`{c2['metric']}`)**: {c2['detail']}\n\n"
        f"### Next Window Adjustments\n\n"
        f"1. Anchor your lead habit (*{telemetry['top_habit']}*) early in the day to lock in the pleasantness buffer.\n"
        f"2. Log meals in one plain sentence right after eating to stay within +/-250 kcal of your {telemetry['calorie_goal']:,} kcal target.\n"
        f"3. Pair unpleasant high-energy check-ins immediately with a five-line journal page or a short Zen reframe."
    )
