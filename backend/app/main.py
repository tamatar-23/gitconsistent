from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1 import (
    auth,
    dashboard,
    feelings,
    habits,
    journals,
    physical,
    reviews,
    stillness,
    zen,
)
from app.core.config import get_settings
from app.core.database import Base, engine

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as conn:
        if conn.dialect.name == "postgresql":
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="gitConsistent four-pillar personal operating system API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router_mod in (
    auth.router,
    dashboard.router,
    habits.router,
    feelings.router,
    journals.router,
    zen.router,
    physical.router,
    stillness.router,
    reviews.router,
):
    app.include_router(router_mod, prefix=settings.api_v1_prefix)


@app.get("/health")
async def healthcheck():
    return {"status": "ok", "service": "gitconsistent-backend"}
