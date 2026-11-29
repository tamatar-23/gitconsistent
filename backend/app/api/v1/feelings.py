from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.data.feelings_64 import FEELINGS_64, FEELINGS_BY_SLUG
from app.models import FeelingLog, User
from app.schemas import FeelingCheckInIn, FeelingDefinitionOut, FeelingLogOut

router = APIRouter(prefix="/feelings", tags=["feelings"])


@router.get("/catalog", response_model=list[FeelingDefinitionOut])
async def get_feelings_catalog():
    return [FeelingDefinitionOut(**spec) for spec in FEELINGS_64]


@router.post("", response_model=FeelingLogOut, status_code=status.HTTP_201_CREATED)
async def log_feeling(
    payload: FeelingCheckInIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    spec = FEELINGS_BY_SLUG.get(payload.slug)
    if spec is None:
        raise HTTPException(status_code=400, detail="Unknown feeling coordinate slug.")

    entry = FeelingLog(
        user_id=user.id,
        slug=spec["slug"],
        label=spec["label"],
        quadrant=spec["quadrant"],
        energy=spec["energy"],
        pleasantness=spec["pleasantness"],
        triggers=[t.strip()[:48] for t in payload.triggers if t.strip()][:8],
        note=payload.note.strip() if payload.note else None,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return FeelingLogOut.model_validate(entry)


@router.get("", response_model=list[FeelingLogOut])
async def list_feeling_logs(
    days: int = Query(default=30, ge=1, le=365),
    limit: int = Query(default=60, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    res = await db.execute(
        select(FeelingLog)
        .where(FeelingLog.user_id == user.id, FeelingLog.recorded_at >= cutoff)
        .order_by(desc(FeelingLog.recorded_at))
        .limit(limit)
    )
    return [FeelingLogOut.model_validate(r) for r in res.scalars().all()]


@router.get("/summary")
async def get_feeling_summary(
    days: int = Query(default=30, ge=1, le=365),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    res = await db.execute(
        select(FeelingLog)
        .where(FeelingLog.user_id == user.id, FeelingLog.recorded_at >= cutoff)
        .order_by(desc(FeelingLog.recorded_at))
    )
    rows = list(res.scalars().all())
    total = len(rows)
    quad_counts = Counter(r.quadrant for r in rows)
    top_feelings = Counter(r.label for r in rows).most_common(5)
    top_triggers = Counter(t for r in rows for t in (r.triggers or [])).most_common(5)

    avg_energy = round(sum(r.energy for r in rows) / total, 2) if total else 0.0
    avg_pleasant = round(sum(r.pleasantness for r in rows) / total, 2) if total else 0.0

    return {
        "total_checkins": total,
        "avg_energy": avg_energy,
        "avg_pleasantness": avg_pleasant,
        "quadrants": {
            q: {
                "count": quad_counts.get(q, 0),
                "pct": round((quad_counts.get(q, 0) / max(1, total)) * 100, 1),
            }
            for q in ("high_pleasant", "low_pleasant", "high_unpleasant", "low_unpleasant")
        },
        "top_feelings": [{"label": lbl, "count": cnt} for lbl, cnt in top_feelings],
        "top_triggers": [{"trigger": tr, "count": cnt} for tr, cnt in top_triggers],
    }
