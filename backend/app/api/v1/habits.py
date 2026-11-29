from collections import Counter, defaultdict
from datetime import date, timedelta
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Habit, HabitLog, User
from app.schemas import HabitCreateIn, HabitOut, HabitToggleIn, HabitUpdateIn, HeatmapCellOut

router = APIRouter(prefix="/habits", tags=["habits"])


def compute_streaks(completed_dates: set[date], today: date) -> tuple[int, int]:
    current = 0
    cursor = today if today in completed_dates else (today - timedelta(days=1))
    while cursor in completed_dates:
        current += 1
        cursor -= timedelta(days=1)

    longest = 0
    if completed_dates:
        ordered = sorted(completed_dates)
        run = 1
        longest = 1
        for i in range(1, len(ordered)):
            if (ordered[i] - ordered[i - 1]).days == 1:
                run += 1
                longest = max(longest, run)
            else:
                run = 1
    return current, longest


def serialize_habit(habit: Habit, logs: list[HabitLog], today: date) -> HabitOut:
    done_dates = {l.log_date for l in logs if l.completed}
    cur_streak, max_streak = compute_streaks(done_dates, today)
    cutoff = today - timedelta(days=30)
    recent = sorted(d.isoformat() for d in done_dates if d >= cutoff)
    return HabitOut(
        id=habit.id,
        name=habit.name,
        description=habit.description,
        frequency=habit.frequency,
        target_days=list(habit.target_days or []),
        archived=habit.archived,
        current_streak=cur_streak,
        longest_streak=max_streak,
        completed_today=today in done_dates,
        completed_dates_recent=recent,
        created_at=habit.created_at,
    )


@router.get("", response_model=list[HabitOut])
async def list_habits(
    include_archived: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Habit).where(Habit.user_id == user.id)
    if not include_archived:
        stmt = stmt.where(Habit.archived.is_(False))
    stmt = stmt.order_by(Habit.sort_order.asc(), Habit.created_at.asc())
    habits = list((await db.execute(stmt)).scalars().all())
    if not habits:
        return []

    l_res = await db.execute(
        select(HabitLog).where(HabitLog.user_id == user.id, HabitLog.completed.is_(True))
    )
    by_habit: dict[uuid.UUID, list[HabitLog]] = defaultdict(list)
    for log in l_res.scalars().all():
        by_habit[log.habit_id].append(log)

    today = date.today()
    return [serialize_habit(h, by_habit.get(h.id, []), today) for h in habits]


@router.post("", response_model=HabitOut, status_code=status.HTTP_201_CREATED)
async def create_habit(
    payload: HabitCreateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    habit = Habit(
        user_id=user.id,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        frequency=payload.frequency,
        target_days=payload.target_days,
    )
    db.add(habit)
    await db.commit()
    await db.refresh(habit)
    return serialize_habit(habit, [], date.today())


@router.patch("/{habit_id}", response_model=HabitOut)
async def update_habit(
    habit_id: uuid.UUID,
    payload: HabitUpdateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Habit).where(Habit.id == habit_id, Habit.user_id == user.id))
    habit = res.scalar_one_or_none()
    if habit is None:
        raise HTTPException(status_code=404, detail="Habit not found.")

    for field in ("name", "description", "frequency", "target_days", "archived"):
        val = getattr(payload, field)
        if val is not None:
            setattr(habit, field, val)
    await db.commit()
    await db.refresh(habit)

    logs = list(
        (
            await db.execute(
                select(HabitLog).where(HabitLog.habit_id == habit.id, HabitLog.completed.is_(True))
            )
        )
        .scalars()
        .all()
    )
    return serialize_habit(habit, logs, date.today())


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_habit(
    habit_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Habit).where(Habit.id == habit_id, Habit.user_id == user.id))
    habit = res.scalar_one_or_none()
    if habit is None:
        raise HTTPException(status_code=404, detail="Habit not found.")
    await db.delete(habit)
    await db.commit()


@router.post("/{habit_id}/toggle", response_model=HabitOut)
async def toggle_habit_log(
    habit_id: uuid.UUID,
    payload: HabitToggleIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Habit).where(Habit.id == habit_id, Habit.user_id == user.id))
    habit = res.scalar_one_or_none()
    if habit is None:
        raise HTTPException(status_code=404, detail="Habit not found.")

    l_res = await db.execute(
        select(HabitLog).where(
            HabitLog.habit_id == habit.id,
            HabitLog.log_date == payload.log_date,
        )
    )
    existing = l_res.scalar_one_or_none()
    if existing is None:
        target_state = True if payload.completed is None else payload.completed
        log = HabitLog(
            habit_id=habit.id,
            user_id=user.id,
            log_date=payload.log_date,
            completed=target_state,
            notes=payload.notes,
        )
        db.add(log)
    else:
        existing.completed = (not existing.completed) if payload.completed is None else payload.completed
        if payload.notes is not None:
            existing.notes = payload.notes

    await db.commit()
    logs = list(
        (
            await db.execute(
                select(HabitLog).where(HabitLog.habit_id == habit.id, HabitLog.completed.is_(True))
            )
        )
        .scalars()
        .all()
    )
    return serialize_habit(habit, logs, date.today())


@router.get("/heatmap", response_model=list[HeatmapCellOut])
async def get_contribution_heatmap(
    days: int = Query(default=365, ge=30, le=371),
    habit_id: uuid.UUID | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    start_date = today - timedelta(days=days - 1)

    h_count_res = await db.execute(
        select(Habit).where(Habit.user_id == user.id, Habit.archived.is_(False))
    )
    active_count = max(1, len(h_count_res.scalars().all()))

    stmt = select(HabitLog).where(
        HabitLog.user_id == user.id,
        HabitLog.log_date >= start_date,
        HabitLog.log_date <= today,
        HabitLog.completed.is_(True),
    )
    if habit_id is not None:
        stmt = stmt.where(HabitLog.habit_id == habit_id)
        active_count = 1

    logs = list((await db.execute(stmt)).scalars().all())
    counts: Counter[date] = Counter(l.log_date for l in logs)

    cells: list[HeatmapCellOut] = []
    for offset in range(days):
        d = start_date + timedelta(days=offset)
        c = counts.get(d, 0)
        if c == 0:
            lvl = 0
        else:
            ratio = c / active_count
            if ratio <= 0.25:
                lvl = 1
            elif ratio <= 0.55:
                lvl = 2
            elif ratio <= 0.85:
                lvl = 3
            else:
                lvl = 4
        cells.append(HeatmapCellOut(date=d.isoformat(), count=c, level=lvl))
    return cells
