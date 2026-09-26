"""Task service — CRUD with filtering, pagination, and tenant isolation."""

import math
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.task import Task, TaskStatus, TaskPriority
from app.db.models.user import User, UserRole
from app.schemas.task import TaskCreate, TaskUpdate, TaskPatch, PaginatedResponse, TaskResponse


async def list_tasks(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    current_user: User,
    *,
    status_filter: TaskStatus | None = None,
    priority_filter: TaskPriority | None = None,
    search: str | None = None,
    assigned_to: uuid.UUID | None = None,
    page: int = 1,
    limit: int = 20,
) -> PaginatedResponse[TaskResponse]:
    """
    List tasks with filtering and pagination.

    Members see only their own tasks.
    Owner/Admin see all tasks in the tenant.
    """
    base_query = select(Task).where(Task.tenant_id == tenant_id)

    # Members can only see their own tasks
    if current_user.role == UserRole.MEMBER:
        base_query = base_query.where(Task.user_id == current_user.id)

    # Filters
    if status_filter:
        base_query = base_query.where(Task.status == status_filter)
    if priority_filter:
        base_query = base_query.where(Task.priority == priority_filter)
    if search:
        search_term = f"%{search}%"
        base_query = base_query.where(
            or_(Task.title.ilike(search_term), Task.description.ilike(search_term))
        )
    if assigned_to:
        base_query = base_query.where(Task.user_id == assigned_to)

    # Count total
    count_query = select(func.count()).select_from(base_query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # Paginate
    offset = (page - 1) * limit
    paginated_query = base_query.order_by(Task.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(paginated_query)
    tasks = list(result.scalars().all())

    # Load assigned user names
    task_responses = []
    for task in tasks:
        tr = TaskResponse.model_validate(task)
        # Load user name
        user_result = await db.execute(select(User.name).where(User.id == task.user_id))
        user_name = user_result.scalar_one_or_none()
        tr.assigned_user_name = user_name
        task_responses.append(tr)

    return PaginatedResponse(
        items=task_responses,
        page=page,
        limit=limit,
        total=total,
        total_pages=math.ceil(total / limit) if limit > 0 else 0,
    )


async def get_task(
    db: AsyncSession, tenant_id: uuid.UUID, task_id: uuid.UUID, current_user: User
) -> Task:
    """Get a single task — tenant-scoped, with member visibility rules."""
    query = select(Task).where(Task.id == task_id, Task.tenant_id == tenant_id)

    if current_user.role == UserRole.MEMBER:
        query = query.where(Task.user_id == current_user.id)

    result = await db.execute(query)
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


async def create_task(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    current_user: User,
    data: TaskCreate,
) -> Task:
    """Create a task. Assigned to the current user or a specified tenant member."""
    assigned_user_id = current_user.id

    if data.assigned_to:
        # Verify the target user is in the same tenant
        result = await db.execute(
            select(User).where(User.id == data.assigned_to, User.tenant_id == tenant_id)
        )
        target_user = result.scalar_one_or_none()
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Assigned user not found in this organization",
            )
        assigned_user_id = target_user.id

    task = Task(
        tenant_id=tenant_id,
        user_id=assigned_user_id,
        title=data.title,
        description=data.description,
        status=data.status,
        priority=data.priority,
        due_date=data.due_date,
    )
    db.add(task)
    await db.flush()
    await db.refresh(task)
    return task


async def update_task(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    task_id: uuid.UUID,
    current_user: User,
    data: TaskUpdate,
) -> Task:
    """Full update (PUT) — owner/admin can update any task; members their own."""
    task = await get_task(db, tenant_id, task_id, current_user)

    if current_user.role == UserRole.MEMBER and task.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot update others' tasks")

    assigned_user_id = task.user_id
    if data.assigned_to:
        result = await db.execute(
            select(User).where(User.id == data.assigned_to, User.tenant_id == tenant_id)
        )
        if not result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assigned user not found")
        assigned_user_id = data.assigned_to

    task.title = data.title
    task.description = data.description
    task.status = data.status
    task.priority = data.priority
    task.due_date = data.due_date
    task.user_id = assigned_user_id

    await db.flush()
    await db.refresh(task)
    return task


async def patch_task(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    task_id: uuid.UUID,
    current_user: User,
    data: TaskPatch,
) -> Task:
    """Partial update (PATCH)."""
    task = await get_task(db, tenant_id, task_id, current_user)

    if current_user.role == UserRole.MEMBER and task.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot update others' tasks")

    if data.title is not None:
        task.title = data.title
    if data.description is not None:
        task.description = data.description
    if data.status is not None:
        task.status = data.status
    if data.priority is not None:
        task.priority = data.priority
    if data.due_date is not None:
        task.due_date = data.due_date
    if data.assigned_to is not None:
        result = await db.execute(
            select(User).where(User.id == data.assigned_to, User.tenant_id == tenant_id)
        )
        if not result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assigned user not found")
        task.user_id = data.assigned_to

    await db.flush()
    await db.refresh(task)
    return task


async def delete_task(
    db: AsyncSession, tenant_id: uuid.UUID, task_id: uuid.UUID, current_user: User
) -> None:
    """Delete a task — members can only delete their own."""
    task = await get_task(db, tenant_id, task_id, current_user)

    if current_user.role == UserRole.MEMBER and task.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot delete others' tasks")

    await db.delete(task)


async def get_dashboard_stats(
    db: AsyncSession, tenant_id: uuid.UUID, current_user: User
) -> dict:
    """Get dashboard statistics for the current tenant."""
    base = select(Task).where(Task.tenant_id == tenant_id)

    if current_user.role == UserRole.MEMBER:
        base = base.where(Task.user_id == current_user.id)

    # Total
    total = await db.execute(select(func.count()).select_from(base.subquery()))
    total_count = total.scalar() or 0

    # By status
    todo = await db.execute(
        select(func.count()).select_from(
            base.where(Task.status == TaskStatus.TODO).subquery()
        )
    )
    todo_count = todo.scalar() or 0

    in_progress = await db.execute(
        select(func.count()).select_from(
            base.where(Task.status == TaskStatus.IN_PROGRESS).subquery()
        )
    )
    in_progress_count = in_progress.scalar() or 0

    completed = await db.execute(
        select(func.count()).select_from(
            base.where(Task.status == TaskStatus.COMPLETED).subquery()
        )
    )
    completed_count = completed.scalar() or 0

    # High priority
    high_priority = await db.execute(
        select(func.count()).select_from(
            base.where(Task.priority == TaskPriority.HIGH).subquery()
        )
    )
    high_priority_count = high_priority.scalar() or 0

    return {
        "total_tasks": total_count,
        "todo": todo_count,
        "in_progress": in_progress_count,
        "completed": completed_count,
        "high_priority": high_priority_count,
    }
