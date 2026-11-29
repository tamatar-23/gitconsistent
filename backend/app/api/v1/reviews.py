from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models import PeriodicReview, User
from app.schemas import PeriodicReviewOut, ReviewGenerateIn
from app.services.correlation import compute_cross_pillar_telemetry, synthesize_review_markdown

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("/telemetry")
async def get_live_telemetry(
    window_type: str = Query(default="weekly", pattern="^(weekly|monthly)$"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    start_d, end_d, telemetry = await compute_cross_pillar_telemetry(db, user.id, window_type)
    return {
        "window_type": window_type,
        "period_start": start_d.isoformat(),
        "period_end": end_d.isoformat(),
        "telemetry": telemetry,
    }


@router.get("", response_model=list[PeriodicReviewOut])
async def list_reviews(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(PeriodicReview)
        .where(PeriodicReview.user_id == user.id)
        .order_by(desc(PeriodicReview.created_at))
        .limit(20)
    )
    return [PeriodicReviewOut.model_validate(r) for r in res.scalars().all()]


@router.post("/generate", response_model=PeriodicReviewOut, status_code=status.HTTP_201_CREATED)
async def generate_review(
    payload: ReviewGenerateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    start_d, end_d, telemetry = await compute_cross_pillar_telemetry(db, user.id, payload.window_type)
    markdown = await synthesize_review_markdown(payload.window_type, telemetry)
    review = PeriodicReview(
        user_id=user.id,
        window_type=payload.window_type,
        period_start=start_d,
        period_end=end_d,
        correlation_telemetry=telemetry,
        report_markdown=markdown,
    )
    db.add(review)
    await db.commit()
    await db.refresh(review)
    return PeriodicReviewOut.model_validate(review)
