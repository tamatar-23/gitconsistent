from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models import StillnessLog, User
from app.schemas import StillnessCreateIn, StillnessLogOut

router = APIRouter(prefix="/stillness", tags=["stillness"])


@router.get("", response_model=list[StillnessLogOut])
async def list_stillness_logs(
    days: int = Query(default=30, ge=1, le=180),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = date.today() - timedelta(days=days - 1)
    res = await db.execute(
        select(StillnessLog)
        .where(StillnessLog.user_id == user.id, StillnessLog.log_date >= cutoff)
        .order_by(desc(StillnessLog.created_at))
    )
    return [StillnessLogOut.model_validate(r) for r in res.scalars().all()]


@router.post("", response_model=StillnessLogOut, status_code=status.HTTP_201_CREATED)
async def create_stillness_log(
    payload: StillnessCreateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_date = payload.log_date or date.today()
    entry = StillnessLog(
        user_id=user.id,
        log_date=target_date,
        kind=payload.kind,
        protocol=payload.protocol,
        duration_seconds=payload.duration_seconds,
        content=payload.content.strip() if payload.content else None,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return StillnessLogOut.model_validate(entry)
