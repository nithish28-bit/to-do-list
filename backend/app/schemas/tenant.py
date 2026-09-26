"""Tenant Pydantic schemas."""

import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class TenantResponse(BaseModel):
    """Tenant response."""
    id: uuid.UUID
    name: str
    slug: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TenantUpdate(BaseModel):
    """Tenant update request."""
    name: str | None = Field(None, min_length=2, max_length=255)
