"""Tenant API routes."""

from fastapi import APIRouter, Depends

from app.core.dependencies import CurrentUser, CurrentTenantId, DbSession, require_role
from app.db.models.user import UserRole
from app.schemas.tenant import TenantResponse, TenantUpdate
from app.services import tenant_service

router = APIRouter(prefix="/api/tenant", tags=["Tenant"])


@router.get("/", response_model=TenantResponse)
async def get_tenant(tenant_id: CurrentTenantId, db: DbSession):
    """Get current tenant information."""
    return await tenant_service.get_tenant(db, tenant_id)


@router.patch(
    "/",
    response_model=TenantResponse,
    dependencies=[Depends(require_role(UserRole.OWNER, UserRole.ADMIN))],
)
async def update_tenant(
    data: TenantUpdate, tenant_id: CurrentTenantId, db: DbSession
):
    """Update tenant information (OWNER/ADMIN only)."""
    return await tenant_service.update_tenant(db, tenant_id, data)
