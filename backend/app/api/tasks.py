"""Task API routes with filtering and pagination."""

import uuid
from fastapi import APIRouter, Query

from app.core.dependencies import CurrentUser, CurrentTenantId, DbSession
from app.db.models.task import TaskStatus, TaskPriority
from app.schemas.auth import MessageResponse
from app.schemas.task import (
    TaskCreate,
    TaskPatch,
    TaskResponse,
    TaskUpdate,
    PaginatedResponse,
)
from app.services import task_service

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


@router.get("/stats")
async def dashboard_stats(
    tenant_id: CurrentTenantId, current_user: CurrentUser, db: DbSession
):
    """Get task statistics for the dashboard."""
    return await task_service.get_dashboard_stats(db, tenant_id, current_user)


@router.get("/", response_model=PaginatedResponse[TaskResponse])
async def list_tasks(
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
    status: TaskStatus | None = Query(None),
    priority: TaskPriority | None = Query(None),
    search: str | None = Query(None),
    assigned_to: uuid.UUID | None = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List tasks with filtering and pagination (tenant-scoped)."""
    return await task_service.list_tasks(
        db,
        tenant_id,
        current_user,
        status_filter=status,
        priority_filter=priority,
        search=search,
        assigned_to=assigned_to,
        page=page,
        limit=limit,
    )


@router.post("/", response_model=TaskResponse, status_code=201)
async def create_task(
    data: TaskCreate,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Create a new task (tenant_id and user_id set automatically)."""
    task = await task_service.create_task(db, tenant_id, current_user, data)
    return TaskResponse.model_validate(task)


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(
    task_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Get a specific task (tenant-scoped)."""
    task = await task_service.get_task(db, tenant_id, task_id, current_user)
    return TaskResponse.model_validate(task)


@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: uuid.UUID,
    data: TaskUpdate,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Full update a task (PUT)."""
    task = await task_service.update_task(db, tenant_id, task_id, current_user, data)
    return TaskResponse.model_validate(task)


@router.patch("/{task_id}", response_model=TaskResponse)
async def patch_task(
    task_id: uuid.UUID,
    data: TaskPatch,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Partial update a task (PATCH)."""
    task = await task_service.patch_task(db, tenant_id, task_id, current_user, data)
    return TaskResponse.model_validate(task)


@router.delete("/{task_id}", response_model=MessageResponse)
async def delete_task(
    task_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    current_user: CurrentUser,
    db: DbSession,
):
    """Delete a task (tenant-scoped)."""
    await task_service.delete_task(db, tenant_id, task_id, current_user)
    return MessageResponse(message="Task deleted successfully")
