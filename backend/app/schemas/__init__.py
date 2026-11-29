from datetime import date, datetime
from typing import Any
import uuid
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    display_name: str
    avatar_url: str | None = None
    sync_api_key: str
    preferences: dict[str, Any]
    created_at: datetime


class AuthRegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(min_length=1, max_length=120)


class AuthLoginIn(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthIn(BaseModel):
    id_token: str


class AuthTokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class HabitCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=400)
    frequency: str = Field(default="daily", pattern="^(daily|weekly)$")
    target_days: list[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4, 5, 6])


class HabitUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=400)
    frequency: str | None = Field(default=None, pattern="^(daily|weekly)$")
    target_days: list[int] | None = None
    archived: bool | None = None


class HabitToggleIn(BaseModel):
    log_date: date
    completed: bool | None = None
    notes: str | None = Field(default=None, max_length=400)


class HabitOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    frequency: str
    target_days: list[int]
    archived: bool
    current_streak: int
    longest_streak: int
    completed_today: bool
    completed_dates_recent: list[str]
    created_at: datetime


class HeatmapCellOut(BaseModel):
    date: str
    count: int
    level: int


class FeelingDefinitionOut(BaseModel):
    slug: str
    label: str
    quadrant: str
    energy: int
    pleasantness: int
    definition: str
    stoic_prompt: str
    shadow_prompt: str


class FeelingCheckInIn(BaseModel):
    slug: str
    triggers: list[str] = Field(default_factory=list)
    note: str | None = Field(default=None, max_length=500)


class FeelingLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    label: str
    quadrant: str
    energy: int
    pleasantness: int
    triggers: list[str]
    note: str | None
    recorded_at: datetime


class JournalCreateIn(BaseModel):
    entry_date: date | None = None
    title: str = Field(default="", max_length=200)
    body_markdown: str = Field(min_length=1, max_length=20000)
    prompt_used: str | None = Field(default=None, max_length=500)
    source_mode: str = Field(default="written", pattern="^(written|voice)$")


class JournalEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    entry_date: date
    entry_seq: int
    title: str
    body_markdown: str
    prompt_used: str | None
    source_mode: str
    sentiment_score: float
    arousal_score: float
    ai_reflection: dict[str, Any]
    created_at: datetime


class ZenSessionCreateIn(BaseModel):
    title: str = Field(default="New conversation", max_length=180)
    stance: str = Field(default="adaptive", pattern="^(adaptive|reflective|cbt|stoic|somatic)$")
    use_context_memory: bool = True


class ZenSessionUpdateIn(BaseModel):
    stance: str | None = Field(default=None, pattern="^(adaptive|reflective|cbt|stoic|somatic)$")
    use_context_memory: bool | None = None


class ZenMessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=8000)


class ZenMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    content: str
    context_citations: list[dict[str, Any]]
    created_at: datetime


class ZenSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    stance: str
    use_context_memory: bool
    updated_at: datetime
    created_at: datetime
    messages: list[ZenMessageOut] = Field(default_factory=list)


class PhysicalUpdateIn(BaseModel):
    metric_date: date | None = None
    steps: int | None = Field(default=None, ge=0, le=200000)
    step_goal: int | None = Field(default=None, ge=500, le=100000)
    calories_burned: int | None = Field(default=None, ge=0, le=20000)
    calories_consumed: int | None = Field(default=None, ge=0, le=20000)
    calorie_goal: int | None = Field(default=None, ge=500, le=15000)
    active_minutes: int | None = Field(default=None, ge=0, le=1440)
    sleep_hours: float | None = Field(default=None, ge=0.0, le=24.0)


class MealParseIn(BaseModel):
    raw_input: str = Field(min_length=2, max_length=500)
    meal_type: str = Field(default="meal", pattern="^(breakfast|lunch|dinner|snack|meal)$")
    meal_date: date | None = None


class MealLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    meal_date: date
    meal_type: str
    raw_input: str
    calories: int
    protein_g: float
    carbs_g: float
    fat_g: float
    logged_at: datetime


class PhysicalDailyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    metric_date: date
    steps: int
    step_goal: int
    calories_burned: int
    calories_consumed: int
    calorie_goal: int
    active_minutes: int
    sleep_hours: float | None
    sync_source: str
    updated_at: datetime


class StillnessCreateIn(BaseModel):
    log_date: date | None = None
    kind: str = Field(pattern="^(breathwork|morning_intention|evening_gratitude)$")
    protocol: str = Field(default="coherent_55", max_length=32)
    duration_seconds: int = Field(default=0, ge=0, le=7200)
    content: str | None = Field(default=None, max_length=4000)


class StillnessLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    log_date: date
    kind: str
    protocol: str
    duration_seconds: int
    content: str | None
    created_at: datetime


class ReviewGenerateIn(BaseModel):
    window_type: str = Field(default="weekly", pattern="^(weekly|monthly)$")


class PeriodicReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    window_type: str
    period_start: date
    period_end: date
    correlation_telemetry: dict[str, Any]
    report_markdown: str
    created_at: datetime
