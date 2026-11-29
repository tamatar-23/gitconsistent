from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.habits import list_habits
from app.api.v1.physical import get_or_create_daily
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import FeelingLog, JournalEntry, MealLog, User
from app.schemas import FeelingLogOut, JournalEntryOut, MealLogOut, PhysicalDailyOut

router = APIRouter(prefix="/today", tags=["today"])


@router.get("")
async def get_today_snapshot(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    habits = await list_habits(include_archived=False, user=user, db=db)

    f_res = await db.execute(
        select(FeelingLog)
        .where(FeelingLog.user_id == user.id)
        .order_by(desc(FeelingLog.recorded_at))
        .limit(1)
    )
    latest_feeling = f_res.scalar_one_or_none()

    j_res = await db.execute(
        select(JournalEntry)
        .where(JournalEntry.user_id == user.id)
        .order_by(desc(JournalEntry.entry_date), desc(JournalEntry.entry_seq))
        .limit(1)
    )
    latest_journal = j_res.scalar_one_or_none()

    phys = await get_or_create_daily(db, user, today)

    m_res = await db.execute(
        select(MealLog)
        .where(MealLog.user_id == user.id, MealLog.meal_date == today)
        .order_by(MealLog.logged_at.asc())
    )
    today_meals = list(m_res.scalars().all())
    await db.commit()

    completed_today = sum(1 for h in habits if h.completed_today)
    longest_active_streak = max((h.current_streak for h in habits), default=0)

    return {
        "date": today.isoformat(),
        "habits": {
            "total": len(habits),
            "completed_today": completed_today,
            "top_current_streak": longest_active_streak,
            "items": habits,
        },
        "latest_feeling": FeelingLogOut.model_validate(latest_feeling) if latest_feeling else None,
        "latest_journal": JournalEntryOut.model_validate(latest_journal) if latest_journal else None,
        "physical": PhysicalDailyOut.model_validate(phys),
        "meals_today": [MealLogOut.model_validate(m) for m in today_meals],
    }
