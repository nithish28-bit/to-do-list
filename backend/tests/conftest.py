"""Pytest fixtures for async testing with FastAPI + SQLAlchemy."""

import asyncio
import uuid
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings
from app.core.security import hash_password, create_access_token
from app.db.database import Base, get_db
from app.db.models.tenant import Tenant
from app.db.models.user import User, UserRole
from app.main import app

settings = get_settings()

# Use the same database for testing (in CI you'd use a separate test DB)
test_engine = create_async_engine(settings.DATABASE_URL, echo=False)
TestSessionLocal = async_sessionmaker(
    test_engine, class_=AsyncSession, expire_on_commit=False
)


@pytest.fixture(scope="session")
def event_loop():
    """Create a session-scoped event loop."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="function")
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide a clean database session for each test."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionLocal() as session:
        yield session

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Provide a test HTTP client with overridden DB dependency."""

    async def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def tenant_a(db_session: AsyncSession) -> Tenant:
    """Create Tenant A."""
    tenant = Tenant(name="Tenant A", slug="tenant-a")
    db_session.add(tenant)
    await db_session.flush()
    return tenant


@pytest_asyncio.fixture
async def tenant_b(db_session: AsyncSession) -> Tenant:
    """Create Tenant B."""
    tenant = Tenant(name="Tenant B", slug="tenant-b")
    db_session.add(tenant)
    await db_session.flush()
    return tenant


@pytest_asyncio.fixture
async def owner_a(db_session: AsyncSession, tenant_a: Tenant) -> User:
    """Create an owner user for Tenant A."""
    user = User(
        tenant_id=tenant_a.id,
        name="Owner A",
        email="owner@tenanta.com",
        password_hash=hash_password("Password123"),
        role=UserRole.OWNER,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def member_a(db_session: AsyncSession, tenant_a: Tenant) -> User:
    """Create a member user for Tenant A."""
    user = User(
        tenant_id=tenant_a.id,
        name="Member A",
        email="member@tenanta.com",
        password_hash=hash_password("Password123"),
        role=UserRole.MEMBER,
    )
    db_session.add(user)
    await db_session.flush()
    return user


@pytest_asyncio.fixture
async def owner_b(db_session: AsyncSession, tenant_b: Tenant) -> User:
    """Create an owner user for Tenant B."""
    user = User(
        tenant_id=tenant_b.id,
        name="Owner B",
        email="owner@tenantb.com",
        password_hash=hash_password("Password123"),
        role=UserRole.OWNER,
    )
    db_session.add(user)
    await db_session.flush()
    return user


def make_auth_header(user: User) -> dict[str, str]:
    """Generate an Authorization header for a given user."""
    token = create_access_token(user.id, user.tenant_id, user.role.value)
    return {"Authorization": f"Bearer {token}"}
