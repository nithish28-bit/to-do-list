"""Tenant service — read and update tenant information."""

import uuid
import re

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.tenant import Tenant
from app.schemas.tenant import TenantUpdate


async def get_tenant(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
    """Retrieve the current user's tenant."""
    result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = result.scalar_one_or_none()
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found")
    return tenant


async def update_tenant(
    db: AsyncSession, tenant_id: uuid.UUID, data: TenantUpdate
) -> Tenant:
    """Update tenant details (name and regenerated slug)."""
    tenant = await get_tenant(db, tenant_id)

    if data.name is not None:
        tenant.name = data.name
        # Regenerate slug
        slug = data.name.lower().strip()
        slug = re.sub(r"[^\w\s-]", "", slug)
        slug = re.sub(r"[\s_]+", "-", slug)
        slug = re.sub(r"-+", "-", slug).strip("-")
        tenant.slug = slug

    return tenant
