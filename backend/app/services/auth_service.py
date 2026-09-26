"""Authentication service — registration, login, token refresh, logout."""

import re
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.models.refresh_token import RefreshToken
from app.db.models.tenant import Tenant
from app.db.models.user import User, UserRole
from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse

settings = get_settings()


def _slugify(name: str) -> str:
    """Create a URL-safe slug from an organization name."""
    slug = name.lower().strip()
    slug = re.sub(r"[^\w\s-]", "", slug)
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-")
    return slug


async def register(db: AsyncSession, data: RegisterRequest) -> TokenResponse:
    """
    Register a new tenant and its owner user.

    Steps:
    1. Create tenant with slug
    2. Create owner user
    3. Issue JWT tokens
    """
    # Generate slug and ensure uniqueness
    base_slug = _slugify(data.organization_name)
    slug = base_slug

    existing = await db.execute(select(Tenant).where(Tenant.slug == slug))
    if existing.scalar_one_or_none():
        # Append a short random suffix
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"

    # Create tenant
    tenant = Tenant(name=data.organization_name, slug=slug)
    db.add(tenant)
    await db.flush()  # get tenant.id

    # Check email uniqueness within tenant
    existing_user = await db.execute(
        select(User).where(User.tenant_id == tenant.id, User.email == data.email)
    )
    if existing_user.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered in this organization",
        )

    # Create owner user
    user = User(
        tenant_id=tenant.id,
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=UserRole.OWNER,
    )
    db.add(user)
    await db.flush()

    # Issue tokens
    access_token = create_access_token(user.id, tenant.id, user.role.value)
    raw_refresh, token_hash = create_refresh_token()

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(refresh_record)

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
    )


async def login(db: AsyncSession, data: LoginRequest) -> TokenResponse:
    """
    Authenticate a user by email + password within a tenant identified by slug.
    """
    invalid_creds = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email, password, or organization",
    )

    # Find tenant by slug
    result = await db.execute(select(Tenant).where(Tenant.slug == data.tenant_slug))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise invalid_creds

    # Find user within tenant
    result = await db.execute(
        select(User).where(User.tenant_id == tenant.id, User.email == data.email)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise invalid_creds
    if not verify_password(data.password, user.password_hash):
        raise invalid_creds
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    # Issue tokens
    access_token = create_access_token(user.id, tenant.id, user.role.value)
    raw_refresh, token_hash = create_refresh_token()

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(refresh_record)

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
    )


async def refresh_tokens(db: AsyncSession, raw_refresh_token: str) -> TokenResponse:
    """
    Exchange a valid refresh token for a new access + refresh token pair.

    The old refresh token is revoked (rotation).
    """
    token_hash = hash_token(raw_refresh_token)

    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    stored_token = result.scalar_one_or_none()

    if not stored_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    if stored_token.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        await db.delete(stored_token)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token expired",
        )

    # Load user
    result = await db.execute(select(User).where(User.id == stored_token.user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        await db.delete(stored_token)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
        )

    # Revoke old token
    await db.delete(stored_token)

    # Issue new pair
    access_token = create_access_token(user.id, user.tenant_id, user.role.value)
    new_raw, new_hash = create_refresh_token()

    new_record = RefreshToken(
        user_id=user.id,
        token_hash=new_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(new_record)

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_raw,
    )


async def logout(db: AsyncSession, user_id: uuid.UUID) -> None:
    """Revoke all refresh tokens for a user."""
    await db.execute(
        delete(RefreshToken).where(RefreshToken.user_id == user_id)
    )
