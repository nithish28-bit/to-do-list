"""Multi-tenant isolation tests — MANDATORY.

These tests ensure Tenant A can NEVER access Tenant B's data.
"""

import pytest
from httpx import AsyncClient

from app.db.models.task import Task, TaskStatus, TaskPriority
from app.db.models.user import User
from app.db.models.tenant import Tenant
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import make_auth_header


@pytest.mark.asyncio
async def test_tenant_a_can_access_own_tasks(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_a: User,
    tenant_a: Tenant,
):
    """Tenant A user can access Tenant A tasks."""
    # Create a task for Tenant A
    task = Task(
        tenant_id=tenant_a.id,
        user_id=owner_a.id,
        title="Tenant A Task",
        status=TaskStatus.TODO,
        priority=TaskPriority.MEDIUM,
    )
    db_session.add(task)
    await db_session.flush()

    headers = make_auth_header(owner_a)
    response = await client.get(f"/api/tasks/{task.id}", headers=headers)
    assert response.status_code == 200
    assert response.json()["title"] == "Tenant A Task"


@pytest.mark.asyncio
async def test_tenant_a_cannot_access_tenant_b_tasks(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_a: User,
    owner_b: User,
    tenant_b: Tenant,
):
    """Tenant A user MUST NOT access Tenant B tasks."""
    # Create a task for Tenant B
    task = Task(
        tenant_id=tenant_b.id,
        user_id=owner_b.id,
        title="Tenant B Secret Task",
        status=TaskStatus.TODO,
        priority=TaskPriority.HIGH,
    )
    db_session.add(task)
    await db_session.flush()

    # Try accessing it as Tenant A user
    headers = make_auth_header(owner_a)
    response = await client.get(f"/api/tasks/{task.id}", headers=headers)
    assert response.status_code == 404  # Not found, because tenant-scoped


@pytest.mark.asyncio
async def test_tenant_a_cannot_access_tenant_b_users(
    client: AsyncClient,
    owner_a: User,
    owner_b: User,
):
    """Tenant A user MUST NOT access Tenant B users."""
    headers = make_auth_header(owner_a)
    response = await client.get(f"/api/users/{owner_b.id}", headers=headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_tenant_a_cannot_modify_tenant_b_task(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_a: User,
    owner_b: User,
    tenant_b: Tenant,
):
    """Tenant A user MUST NOT modify Tenant B tasks."""
    task = Task(
        tenant_id=tenant_b.id,
        user_id=owner_b.id,
        title="B's Task",
        status=TaskStatus.TODO,
        priority=TaskPriority.LOW,
    )
    db_session.add(task)
    await db_session.flush()

    headers = make_auth_header(owner_a)
    response = await client.patch(
        f"/api/tasks/{task.id}",
        headers=headers,
        json={"title": "HACKED!"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_tenant_a_cannot_delete_tenant_b_task(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_a: User,
    owner_b: User,
    tenant_b: Tenant,
):
    """Tenant A user MUST NOT delete Tenant B tasks."""
    task = Task(
        tenant_id=tenant_b.id,
        user_id=owner_b.id,
        title="B's Protected Task",
        status=TaskStatus.TODO,
        priority=TaskPriority.MEDIUM,
    )
    db_session.add(task)
    await db_session.flush()

    headers = make_auth_header(owner_a)
    response = await client.delete(f"/api/tasks/{task.id}", headers=headers)
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_task_list_is_tenant_scoped(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_a: User,
    owner_b: User,
    tenant_a: Tenant,
    tenant_b: Tenant,
):
    """Task listing must only return tasks from the user's tenant."""
    # Task in A
    task_a = Task(
        tenant_id=tenant_a.id, user_id=owner_a.id,
        title="A's Task", status=TaskStatus.TODO, priority=TaskPriority.LOW,
    )
    # Task in B
    task_b = Task(
        tenant_id=tenant_b.id, user_id=owner_b.id,
        title="B's Task", status=TaskStatus.TODO, priority=TaskPriority.LOW,
    )
    db_session.add_all([task_a, task_b])
    await db_session.flush()

    # List as Tenant A
    headers = make_auth_header(owner_a)
    response = await client.get("/api/tasks/", headers=headers)
    assert response.status_code == 200
    data = response.json()
    titles = [t["title"] for t in data["items"]]
    assert "A's Task" in titles
    assert "B's Task" not in titles


@pytest.mark.asyncio
async def test_user_list_is_tenant_scoped(
    client: AsyncClient,
    owner_a: User,
    owner_b: User,
):
    """User listing must only return users from the user's tenant."""
    headers = make_auth_header(owner_a)
    response = await client.get("/api/users/", headers=headers)
    assert response.status_code == 200
    emails = [u["email"] for u in response.json()]
    assert "owner@tenanta.com" in emails
    assert "owner@tenantb.com" not in emails
