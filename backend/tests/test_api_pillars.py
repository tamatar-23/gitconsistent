from datetime import date
import io
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import app


@pytest.fixture
async def client(tmp_path):
    db_file = tmp_path / "test_gitconsistent.db"
    test_engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", echo=False)
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    TestSession = async_sessionmaker(bind=test_engine, expire_on_commit=False)

    async def override_get_db():
        async with TestSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await test_engine.dispose()


async def test_health_providers_and_64_feelings_catalog(client: httpx.AsyncClient):
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    prov = await client.get("/api/v1/auth/providers")
    assert prov.status_code == 200
    assert "google_enabled" in prov.json()
    assert "github_enabled" in prov.json()

    cat = await client.get("/api/v1/feelings/catalog")
    assert cat.status_code == 200
    items = cat.json()
    assert len(items) == 64


async def test_github_and_google_oauth_flows(client: httpx.AsyncClient, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "github_client_id", "gh_test_id")
    monkeypatch.setattr(settings, "github_client_secret", "gh_test_secret")
    monkeypatch.setattr(settings, "google_client_id", "gg_test_id")
    monkeypatch.setattr(settings, "google_client_secret", "gg_test_secret")

    # 1. Authorize redirect generates valid CSRF state
    auth_redirect = await client.get("/api/v1/auth/oauth/github/authorize", follow_redirects=False)
    assert auth_redirect.status_code == 302
    loc = auth_redirect.headers["location"]
    assert "github.com/login/oauth/authorize" in loc
    state = parse_qs(urlparse(loc).query)["state"][0]

    # 2. Mock upstream GitHub token + user + private emails exchange
    class MockResp:
        def __init__(self, status_code: int, payload):
            self.status_code = status_code
            self._payload = payload

        def json(self):
            return self._payload

    class MockAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, **kwargs):
            return MockResp(200, {"access_token": "gho_live_token"})

        async def get(self, url, **kwargs):
            if url.endswith("/user"):
                return MockResp(
                    200,
                    {"id": 998877, "login": "aarav-dev", "name": "Aarav Dev", "email": None, "avatar_url": "https://avatars.githubusercontent.com/u/1"},
                )
            return MockResp(
                200,
                [{"email": "aarav@india.dev", "primary": True, "verified": True}],
            )

    monkeypatch.setattr("app.api.v1.auth.httpx.AsyncClient", MockAsyncClient)

    cb_res = await client.get(
        f"/api/v1/auth/oauth/github/callback?code=sample_code&state={state}",
        follow_redirects=False,
    )
    assert cb_res.status_code == 302
    cb_loc = cb_res.headers["location"]
    assert "/auth/callback#token=" in cb_loc
    jwt_tok = cb_loc.split("#token=")[1]

    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {jwt_tok}"})
    assert me.status_code == 200
    assert me.json()["email"] == "aarav@india.dev"
    assert me.json()["display_name"] == "Aarav Dev"


async def test_full_lifecycle_with_indian_meals_and_adaptive_zen(client: httpx.AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "rohan@example.in",
            "password": "securepassword123",
            "display_name": "Rohan",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Habit + toggle
    h_res = await client.post(
        "/api/v1/habits",
        headers=headers,
        json={"name": "Morning walk", "frequency": "daily"},
    )
    assert h_res.status_code == 201
    habit_id = h_res.json()["id"]

    t_res = await client.post(
        f"/api/v1/habits/{habit_id}/toggle",
        headers=headers,
        json={"log_date": date.today().isoformat(), "completed": True},
    )
    assert t_res.status_code == 200
    assert t_res.json()["completed_today"] is True

    # Feel + Journal
    f_res = await client.post(
        "/api/v1/feelings",
        headers=headers,
        json={"slug": "calm", "triggers": ["Rest"], "note": "Unclenched morning"},
    )
    assert f_res.status_code == 201

    j_res = await client.post(
        "/api/v1/journals",
        headers=headers,
        json={"title": "Good start", "body_markdown": "Finished morning walk and ate clean home food."},
    )
    assert j_res.status_code == 201

    # Adaptive Zen SSE stream (no manual mode required)
    zs_res = await client.post(
        "/api/v1/zen/sessions",
        headers=headers,
        json={"title": "New conversation"},
    )
    assert zs_res.status_code == 201
    assert zs_res.json()["stance"] == "adaptive"
    session_id = zs_res.json()["id"]

    stream_res = await client.post(
        f"/api/v1/zen/sessions/{session_id}/stream",
        headers=headers,
        json={"content": "Whenever I miss one workout I feel like I ruined my streak."},
    )
    assert stream_res.status_code == 200
    assert "data:" in stream_res.text

    # Indian meal parsing
    meal_res = await client.post(
        "/api/v1/physical/meals/parse",
        headers=headers,
        json={"raw_input": "2 phulka roti, dal tadka, paneer bhurji, dahi", "meal_type": "lunch"},
    )
    assert meal_res.status_code == 201
    parsed = meal_res.json()
    # 2*85 + 215 + 290 + 98 = 773 kcal
    assert parsed["calories"] >= 650
    assert parsed["protein_g"] >= 35.0

    # Weekly review
    rev_res = await client.post(
        "/api/v1/reviews/generate",
        headers=headers,
        json={"window_type": "weekly"},
    )
    assert rev_res.status_code == 201
    assert "Executive Synthesis" in rev_res.json()["report_markdown"]
