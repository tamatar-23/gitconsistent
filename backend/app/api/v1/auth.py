from datetime import datetime, timedelta, timezone
import secrets
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_sync_key,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models import User
from app.schemas import AuthLoginIn, AuthRegisterIn, AuthTokenOut, GoogleAuthIn, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _create_oauth_state(provider: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "purpose": "oauth_state",
        "provider": provider,
        "nonce": secrets.token_urlsafe(12),
        "exp": int((now + timedelta(minutes=10)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def _verify_oauth_state(state: str, expected_provider: str) -> bool:
    settings = get_settings()
    try:
        data = jwt.decode(state, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        return data.get("purpose") == "oauth_state" and data.get("provider") == expected_provider
    except jwt.PyJWTError:
        return False


async def _upsert_oauth_user(
    db: AsyncSession,
    *,
    email: str,
    display_name: str,
    avatar_url: str | None = None,
    google_sub: str | None = None,
    github_id: str | None = None,
) -> User:
    clean_email = email.strip().lower()
    user: User | None = None

    if google_sub:
        res = await db.execute(select(User).where(User.google_sub == google_sub))
        user = res.scalar_one_or_none()
    if user is None and github_id:
        res = await db.execute(select(User).where(User.github_id == github_id))
        user = res.scalar_one_or_none()
    if user is None:
        res = await db.execute(select(User).where(User.email == clean_email))
        user = res.scalar_one_or_none()

    if user is None:
        user = User(
            email=clean_email,
            display_name=display_name.strip() or clean_email.split("@")[0],
            google_sub=google_sub,
            github_id=github_id,
            avatar_url=avatar_url,
            sync_api_key=generate_sync_key(),
            preferences={"theme": "carbon", "calorie_goal": 2200},
        )
        db.add(user)
    else:
        if google_sub and not user.google_sub:
            user.google_sub = google_sub
        if github_id and not user.github_id:
            user.github_id = github_id
        if avatar_url:
            user.avatar_url = avatar_url
        if display_name and not user.display_name:
            user.display_name = display_name.strip()

    await db.commit()
    await db.refresh(user)
    return user


@router.get("/providers")
async def get_oauth_providers():
    settings = get_settings()
    return {
        "google_enabled": bool(settings.google_client_id and settings.google_client_secret),
        "github_enabled": bool(settings.github_client_id and settings.github_client_secret),
        "google_callback_url": settings.google_redirect_uri,
        "github_callback_url": settings.github_redirect_uri,
    }


@router.post("/register", response_model=AuthTokenOut, status_code=status.HTTP_201_CREATED)
async def register(payload: AuthRegisterIn, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == payload.email.lower()))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(
        email=payload.email.lower(),
        display_name=payload.display_name.strip(),
        password_hash=hash_password(payload.password),
        sync_api_key=generate_sync_key(),
        preferences={"theme": "carbon", "calorie_goal": 2200},
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    token = create_access_token(user.id, user.email)
    return AuthTokenOut(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthTokenOut)
async def login(payload: AuthLoginIn, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if user is None or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(user.id, user.email)
    return AuthTokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/oauth/google/authorize")
async def google_oauth_authorize():
    settings = get_settings()
    if not settings.google_client_id or not settings.google_client_secret:
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=google_not_configured",
            status_code=status.HTTP_302_FOUND,
        )
    state = _create_oauth_state("google")
    params = urlencode(
        {
            "client_id": settings.google_client_id,
            "redirect_uri": settings.google_redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "online",
            "prompt": "select_account",
        }
    )
    return RedirectResponse(
        url=f"https://accounts.google.com/o/oauth2/v2/auth?{params}",
        status_code=status.HTTP_302_FOUND,
    )


@router.get("/oauth/google/callback")
async def google_oauth_callback(
    code: str | None = Query(default=None),
    state: str | None = Query(default=None),
    error: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if error or not code or not state or not _verify_oauth_state(state, "google"):
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=google_oauth_failed",
            status_code=status.HTTP_302_FOUND,
        )

    async with httpx.AsyncClient(timeout=12.0) as client:
        token_resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            return RedirectResponse(
                url=f"{settings.frontend_url}/signin?error=google_token_exchange_failed",
                status_code=status.HTTP_302_FOUND,
            )
        access_tok = token_resp.json().get("access_token")
        profile_resp = await client.get(
            "https://openidconnect.googleapis.com/v1/userinfo",
            headers={"Authorization": f"Bearer {access_tok}"},
        )
        if profile_resp.status_code != 200:
            return RedirectResponse(
                url=f"{settings.frontend_url}/signin?error=google_profile_failed",
                status_code=status.HTTP_302_FOUND,
            )
        info = profile_resp.json()

    email = str(info.get("email") or "").lower()
    sub = str(info.get("sub") or "")
    name = str(info.get("name") or email.split("@")[0])
    picture = info.get("picture")
    if not email or not sub:
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=google_missing_email",
            status_code=status.HTTP_302_FOUND,
        )

    user = await _upsert_oauth_user(
        db,
        email=email,
        display_name=name,
        avatar_url=str(picture) if picture else None,
        google_sub=sub,
    )
    jwt_token = create_access_token(user.id, user.email)
    return RedirectResponse(
        url=f"{settings.frontend_url}/auth/callback#token={jwt_token}",
        status_code=status.HTTP_302_FOUND,
    )


@router.get("/oauth/github/authorize")
async def github_oauth_authorize():
    settings = get_settings()
    if not settings.github_client_id or not settings.github_client_secret:
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=github_not_configured",
            status_code=status.HTTP_302_FOUND,
        )
    state = _create_oauth_state("github")
    params = urlencode(
        {
            "client_id": settings.github_client_id,
            "redirect_uri": settings.github_redirect_uri,
            "scope": "read:user user:email",
            "state": state,
        }
    )
    return RedirectResponse(
        url=f"https://github.com/login/oauth/authorize?{params}",
        status_code=status.HTTP_302_FOUND,
    )


@router.get("/oauth/github/callback")
async def github_oauth_callback(
    code: str | None = Query(default=None),
    state: str | None = Query(default=None),
    error: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if error or not code or not state or not _verify_oauth_state(state, "github"):
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=github_oauth_failed",
            status_code=status.HTTP_302_FOUND,
        )

    gh_headers = {"Accept": "application/json", "User-Agent": "gitConsistent-OAuth"}
    async with httpx.AsyncClient(timeout=12.0, headers=gh_headers) as client:
        token_resp = await client.post(
            "https://github.com/login/oauth/access_token",
            data={
                "client_id": settings.github_client_id,
                "client_secret": settings.github_client_secret,
                "code": code,
                "redirect_uri": settings.github_redirect_uri,
            },
        )
        if token_resp.status_code != 200:
            return RedirectResponse(
                url=f"{settings.frontend_url}/signin?error=github_token_exchange_failed",
                status_code=status.HTTP_302_FOUND,
            )
        gh_token = token_resp.json().get("access_token")
        if not gh_token:
            return RedirectResponse(
                url=f"{settings.frontend_url}/signin?error=github_token_missing",
                status_code=status.HTTP_302_FOUND,
            )

        auth_headers = {**gh_headers, "Authorization": f"Bearer {gh_token}"}
        user_resp = await client.get("https://api.github.com/user", headers=auth_headers)
        if user_resp.status_code != 200:
            return RedirectResponse(
                url=f"{settings.frontend_url}/signin?error=github_profile_failed",
                status_code=status.HTTP_302_FOUND,
            )
        gh_user = user_resp.json()
        email = gh_user.get("email")

        if not email:
            emails_resp = await client.get("https://api.github.com/user/emails", headers=auth_headers)
            if emails_resp.status_code == 200:
                emails_list = emails_resp.json()
                if isinstance(emails_list, list):
                    primary_verified = next(
                        (e.get("email") for e in emails_list if e.get("primary") and e.get("verified")),
                        None,
                    )
                    any_verified = next(
                        (e.get("email") for e in emails_list if e.get("verified")),
                        None,
                    )
                    email = primary_verified or any_verified

    github_id = str(gh_user.get("id") or "")
    login_handle = str(gh_user.get("login") or "member")
    display_name = str(gh_user.get("name") or login_handle)
    avatar_url = gh_user.get("avatar_url")
    if not email or not github_id:
        return RedirectResponse(
            url=f"{settings.frontend_url}/signin?error=github_missing_verified_email",
            status_code=status.HTTP_302_FOUND,
        )

    user = await _upsert_oauth_user(
        db,
        email=str(email),
        display_name=display_name,
        avatar_url=str(avatar_url) if avatar_url else None,
        github_id=github_id,
    )
    jwt_token = create_access_token(user.id, user.email)
    return RedirectResponse(
        url=f"{settings.frontend_url}/auth/callback#token={jwt_token}",
        status_code=status.HTTP_302_FOUND,
    )


@router.post("/google", response_model=AuthTokenOut)
async def google_id_token_exchange(payload: GoogleAuthIn, db: AsyncSession = Depends(get_db)):
    settings = get_settings()
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": payload.id_token},
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google ID token.")

    info = resp.json()
    if settings.google_client_id and info.get("aud") != settings.google_client_id:
        raise HTTPException(status_code=401, detail="Google token audience mismatch.")

    email = str(info.get("email", "")).lower()
    sub = str(info.get("sub", ""))
    name = str(info.get("name") or email.split("@")[0] or "Member")
    if not email or not sub:
        raise HTTPException(status_code=400, detail="Google token missing email or subject.")

    user = await _upsert_oauth_user(
        db,
        email=email,
        display_name=name,
        avatar_url=info.get("picture"),
        google_sub=sub,
    )
    token = create_access_token(user.id, user.email)
    return AuthTokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
async def get_me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.post("/rotate-sync-key", response_model=UserOut)
async def rotate_sync_key(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.sync_api_key = generate_sync_key()
    await db.commit()
    await db.refresh(user)
    return UserOut.model_validate(user)
