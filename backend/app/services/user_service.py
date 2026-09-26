"""User service — CRUD for users within a tenant."""

import uuid

from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.db.models.user import User, UserRole
from app.schemas.user import UserCreate, UserUpdate


async def list_users(
    db: AsyncSession, tenant_id: uuid.UUID
) -> list[User]:
    """List all users in the current tenant."""
    result = await db.execute(
        select(User).where(User.tenant_id == tenant_id).order_by(User.created_at)
    )
    return list(result.scalars().all())


async def get_user(
    db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID
) -> User:
    """Get a single user — tenant-scoped."""
    result = await db.execute(
        select(User).where(User.id == user_id, User.tenant_id == tenant_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


async def create_user(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    data: UserCreate,
    current_user_role: UserRole,
) -> User:
    """
    Create a user within the tenant.

    Members cannot create admins/owners.
    Admins cannot create owners.
    """
    # Role escalation guard
    if data.role == UserRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot create OWNER users",
        )
    if data.role == UserRole.ADMIN and current_user_role not in (UserRole.OWNER,):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only OWNER can create ADMIN users",
        )

    # Check email uniqueness within tenant
    existing = await db.execute(
        select(User).where(User.tenant_id == tenant_id, User.email == data.email)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already exists in this organization",
        )

    user = User(
        tenant_id=tenant_id,
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
    )
    db.add(user)
    await db.flush()
    return user


async def update_user(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    data: UserUpdate,
    current_user: User,
) -> User:
    """Update a user — with role escalation guards."""
    user = await get_user(db, tenant_id, user_id)

    # Prevent modifying the OWNER role
    if user.role == UserRole.OWNER and data.role is not None and data.role != UserRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot demote the organization owner",
        )

    if data.role is not None:
        if data.role == UserRole.OWNER:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot assign OWNER role",
            )
        if data.role == UserRole.ADMIN and current_user.role != UserRole.OWNER:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only OWNER can promote to ADMIN",
            )
        user.role = data.role

    if data.name is not None:
        user.name = data.name
    if data.is_active is not None:
        if user.id == current_user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot deactivate yourself",
            )
        user.is_active = data.is_active

    return user


async def delete_user(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User,
) -> None:
    """Delete a user — cannot delete yourself or the owner."""
    user = await get_user(db, tenant_id, user_id)

    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete yourself",
        )
    if user.role == UserRole.OWNER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot delete the organization owner",
        )

    await db.delete(user)
