"""User management API routes."""

import uuid
from fastapi import APIRouter, Depends

from app.core.dependencies import CurrentUser, CurrentTenantId, DbSession, require_role
from app.db.models.user import UserRole
from app.schemas.auth import MessageResponse
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get(
    "/",
    response_model=list[UserResponse],
    dependencies=[Depends(require_role(UserRole.OWNER, UserRole.ADMIN))],
)
async def list_users(tenant_id: CurrentTenantId, db: DbSession):
    """List all users in the current tenant (OWNER/ADMIN only)."""
    return await user_service.list_users(db, tenant_id)


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[Depends(require_role(UserRole.OWNER, UserRole.ADMIN))],
)
async def get_user(user_id: uuid.UUID, tenant_id: CurrentTenantId, db: DbSession):
    """Get a user by ID (OWNER/ADMIN only)."""
    return await user_service.get_user(db, tenant_id, user_id)


@router.post(
    "/",
    response_model=UserResponse,
    status_code=201,
)
async def create_user(
    data: UserCreate,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Create a new user in the current tenant (OWNER/ADMIN only)."""
    if current_user.role not in (UserRole.OWNER, UserRole.ADMIN):
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return await user_service.create_user(db, tenant_id, data, current_user.role)


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
)
async def update_user(
    user_id: uuid.UUID,
    data: UserUpdate,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Update a user (OWNER/ADMIN only)."""
    if current_user.role not in (UserRole.OWNER, UserRole.ADMIN):
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return await user_service.update_user(db, tenant_id, user_id, data, current_user)


@router.delete(
    "/{user_id}",
    response_model=MessageResponse,
)
async def delete_user(
    user_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Delete a user (OWNER/ADMIN only)."""
    if current_user.role not in (UserRole.OWNER, UserRole.ADMIN):
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    await user_service.delete_user(db, tenant_id, user_id, current_user)
    return MessageResponse(message="User deleted successfully")
