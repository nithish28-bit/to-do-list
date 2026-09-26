"""Task Pydantic schemas."""

import uuid
from datetime import date, datetime
from typing import Generic, TypeVar

from pydantic import BaseModel, Field

from app.db.models.task import TaskStatus, TaskPriority


class TaskCreate(BaseModel):
    """Create task request."""
    title: str = Field(..., min_length=1, max_length=500)
    description: str | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    status: TaskStatus = TaskStatus.TODO
    due_date: date | None = None
    assigned_to: uuid.UUID | None = None  # optional: assign to another user in tenant


class TaskUpdate(BaseModel):
    """Full task update (PUT)."""
    title: str = Field(..., min_length=1, max_length=500)
    description: str | None = None
    status: TaskStatus = TaskStatus.TODO
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: date | None = None
    assigned_to: uuid.UUID | None = None


class TaskPatch(BaseModel):
    """Partial task update (PATCH)."""
    title: str | None = Field(None, min_length=1, max_length=500)
    description: str | None = None
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    due_date: date | None = None
    assigned_to: uuid.UUID | None = None


class TaskResponse(BaseModel):
    """Task response."""
    id: uuid.UUID
    tenant_id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    due_date: date | None
    created_at: datetime
    updated_at: datetime
    assigned_user_name: str | None = None

    model_config = {"from_attributes": True}


# Generic paginated response
T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    """Paginated list response."""
    items: list[T]
    page: int
    limit: int
    total: int
    total_pages: int
