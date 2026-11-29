from datetime import date, datetime, timedelta, timezone
from typing import Any
import uuid

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user, get_sync_user
from app.models import MealLog, PhysicalDaily, User
from app.schemas import MealLogOut, MealParseIn, PhysicalDailyOut, PhysicalUpdateIn
from app.services.health_sync import normalize_health_record, parse_uploaded_health_file
from app.services.meal_parser import parse_meal_description

router = APIRouter(prefix="/physical", tags=["physical"])


async def get_or_create_daily(db: AsyncSession, user: User, target_date: date) -> PhysicalDaily:
    res = await db.execute(
        select(PhysicalDaily).where(
            PhysicalDaily.user_id == user.id,
            PhysicalDaily.metric_date == target_date,
        )
    )
    row = res.scalar_one_or_none()
    if row is None:
        prefs = user.preferences or {}
        row = PhysicalDaily(
            user_id=user.id,
            metric_date=target_date,
            step_goal=int(prefs.get("step_goal", 8500)),
            calorie_goal=int(prefs.get("calorie_goal", 2200)),
        )
        db.add(row)
        await db.flush()
    return row


@router.get("/today", response_model=PhysicalDailyOut)
async def get_today_physical(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = await get_or_create_daily(db, user, date.today())
    await db.commit()
    await db.refresh(row)
    return PhysicalDailyOut.model_validate(row)


@router.get("/history", response_model=list[PhysicalDailyOut])
async def list_physical_history(
    days: int = Query(default=14, ge=1, le=180),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    cutoff = date.today() - timedelta(days=days - 1)
    res = await db.execute(
        select(PhysicalDaily)
        .where(PhysicalDaily.user_id == user.id, PhysicalDaily.metric_date >= cutoff)
        .order_by(desc(PhysicalDaily.metric_date))
    )
    return [PhysicalDailyOut.model_validate(r) for r in res.scalars().all()]


@router.patch("/daily", response_model=PhysicalDailyOut)
async def update_physical_daily(
    payload: PhysicalUpdateIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_date = payload.metric_date or date.today()
    row = await get_or_create_daily(db, user, target_date)
    for field in (
        "steps",
        "step_goal",
        "calories_burned",
        "calories_consumed",
        "calorie_goal",
        "active_minutes",
        "sleep_hours",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(row, field, val)
    row.sync_source = "manual"
    row.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(row)
    return PhysicalDailyOut.model_validate(row)


@router.get("/meals", response_model=list[MealLogOut])
async def list_meals(
    meal_date: date | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    d = meal_date or date.today()
    res = await db.execute(
        select(MealLog)
        .where(MealLog.user_id == user.id, MealLog.meal_date == d)
        .order_by(MealLog.logged_at.asc())
    )
    return [MealLogOut.model_validate(m) for m in res.scalars().all()]


@router.post("/meals/parse", response_model=MealLogOut, status_code=status.HTTP_201_CREATED)
async def parse_and_log_meal(
    payload: MealParseIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_date = payload.meal_date or date.today()
    macros = await parse_meal_description(payload.raw_input)
    meal = MealLog(
        user_id=user.id,
        meal_date=target_date,
        meal_type=payload.meal_type,
        raw_input=payload.raw_input.strip(),
        calories=macros["calories"],
        protein_g=macros["protein_g"],
        carbs_g=macros["carbs_g"],
        fat_g=macros["fat_g"],
    )
    db.add(meal)
    await db.flush()

    meals_res = await db.execute(
        select(MealLog).where(MealLog.user_id == user.id, MealLog.meal_date == target_date)
    )
    total_consumed = sum(m.calories for m in meals_res.scalars().all())
    daily = await get_or_create_daily(db, user, target_date)
    daily.calories_consumed = total_consumed
    daily.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(meal)
    return MealLogOut.model_validate(meal)


@router.delete("/meals/{meal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meal(
    meal_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(MealLog).where(MealLog.id == meal_id, MealLog.user_id == user.id))
    meal = res.scalar_one_or_none()
    if meal is None:
        raise HTTPException(status_code=404, detail="Meal entry not found.")
    target_date = meal.meal_date
    await db.delete(meal)
    await db.flush()

    meals_res = await db.execute(
        select(MealLog).where(MealLog.user_id == user.id, MealLog.meal_date == target_date)
    )
    daily = await get_or_create_daily(db, user, target_date)
    daily.calories_consumed = sum(m.calories for m in meals_res.scalars().all())
    await db.commit()


@router.post("/webhook")
async def receive_health_connect_webhook(
    payload: dict[str, Any] = Body(...),
    user: User = Depends(get_sync_user),
    db: AsyncSession = Depends(get_db),
):
    raw_records = payload.get("records") if isinstance(payload.get("records"), list) else [payload]
    upserted = 0
    for rec in raw_records:
        if not isinstance(rec, dict):
            continue
        norm = normalize_health_record(rec, default_source="health_connect")
        if not norm:
            continue
        row = await get_or_create_daily(db, user, norm["metric_date"])
        for field in ("steps", "calories_burned", "calories_consumed", "active_minutes", "sleep_hours"):
            if norm[field] is not None:
                setattr(row, field, norm[field])
        row.sync_source = norm["sync_source"]
        row.raw_payload = rec
        row.updated_at = datetime.now(timezone.utc)
        upserted += 1

    await db.commit()
    return {"status": "synced", "records_upserted": upserted}


@router.post("/import")
async def import_samsung_or_google_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw_bytes = await file.read()
    records = parse_uploaded_health_file(file.filename or "export.csv", raw_bytes)
    if not records:
        raise HTTPException(
            status_code=400,
            detail="No recognizable step or calorie columns found in uploaded file.",
        )

    for norm in records:
        row = await get_or_create_daily(db, user, norm["metric_date"])
        for field in ("steps", "calories_burned", "calories_consumed", "active_minutes", "sleep_hours"):
            if norm[field] is not None:
                setattr(row, field, norm[field])
        row.sync_source = norm["sync_source"]
        row.updated_at = datetime.now(timezone.utc)

    await db.commit()
    return {"status": "imported", "days_updated": len(records)}


@router.get("/sync-status")
async def get_sync_configuration(user: User = Depends(get_current_user)):
    settings = get_settings()
    return {
        "sync_api_key": user.sync_api_key,
        "webhook_path": "/api/v1/physical/webhook",
        "health_connect_ready": True,
        "samsung_csv_import_ready": True,
        "google_oauth_configured": bool(settings.google_client_id),
        "fitbit_oauth_configured": bool(settings.fitbit_client_id),
        "platform_note": (
            "Google Fit REST API sunsets at the end of 2026 in favor of Android Health Connect, "
            "where Samsung Health and Pixel/Fitbit sync natively. Use your personal X-Sync-Key "
            "webhook for automatic daily sync or drop Samsung Health / Google Takeout exports directly."
        ),
    }
