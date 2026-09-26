"""User Pydantic schemas."""

import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

from app.db.models.user import UserRole


class UserResponse(BaseModel):
    """User response — never includes password hash."""
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    """Create a user within the current tenant (OWNER/ADMIN only)."""
    name: str = Field(..., min_length=1, max_length=255)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.MEMBER


class UserUpdate(BaseModel):
    """Update a user."""
    name: str | None = Field(None, min_length=1, max_length=255)
    role: UserRole | None = None
    is_active: bool | None = None
