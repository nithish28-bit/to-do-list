"""Authentication tests."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_success(client: AsyncClient):
    """Test successful registration creates tenant + owner."""
    response = await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Test Corp",
            "name": "John Doe",
            "email": "john@testcorp.com",
            "password": "StrongPassword123",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    """Test successful login after registration."""
    # Register first
    await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Login Corp",
            "name": "Jane",
            "email": "jane@logincorp.com",
            "password": "StrongPassword123",
        },
    )

    # Login
    response = await client.post(
        "/api/auth/login",
        json={
            "email": "jane@logincorp.com",
            "password": "StrongPassword123",
            "tenant_slug": "login-corp",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data


@pytest.mark.asyncio
async def test_login_invalid_password(client: AsyncClient):
    """Test login with wrong password."""
    # Register first
    await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Bad Pass Corp",
            "name": "User",
            "email": "user@badpass.com",
            "password": "StrongPassword123",
        },
    )

    response = await client.post(
        "/api/auth/login",
        json={
            "email": "user@badpass.com",
            "password": "WrongPassword",
            "tenant_slug": "bad-pass-corp",
        },
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_me_endpoint(client: AsyncClient):
    """Test GET /api/auth/me returns current user."""
    reg = await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Me Corp",
            "name": "Me User",
            "email": "me@mecorp.com",
            "password": "StrongPassword123",
        },
    )
    token = reg.json()["access_token"]

    response = await client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "me@mecorp.com"
    assert data["role"] == "OWNER"


@pytest.mark.asyncio
async def test_expired_token(client: AsyncClient):
    """Test access with an expired/invalid token."""
    response = await client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.token.here"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token(client: AsyncClient):
    """Test token refresh flow."""
    reg = await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Refresh Corp",
            "name": "Refresh User",
            "email": "refresh@corp.com",
            "password": "StrongPassword123",
        },
    )
    refresh_token = reg.json()["refresh_token"]

    response = await client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data


@pytest.mark.asyncio
async def test_logout(client: AsyncClient):
    """Test logout revokes refresh tokens."""
    reg = await client.post(
        "/api/auth/register",
        json={
            "organization_name": "Logout Corp",
            "name": "Logout User",
            "email": "logout@corp.com",
            "password": "StrongPassword123",
        },
    )
    token = reg.json()["access_token"]
    refresh = reg.json()["refresh_token"]

    # Logout
    response = await client.post(
        "/api/auth/logout",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Try using old refresh token
    response = await client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh},
    )
    assert response.status_code == 401
