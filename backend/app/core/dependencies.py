"""FastAPI dependencies for authentication, tenant isolation, and RBAC."""

import uuid
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decode_access_token
from app.db.database import get_db
from app.db.models.user import User, UserRole

security_scheme = HTTPBearer()


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security_scheme)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    """
    Extract and validate the JWT, then load the user from the database.

    Ensures:
    - Token is valid and not expired
    - User exists
    - User is active
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_access_token(credentials.credentials)
        user_id_str: str | None = payload.get("sub")
        if user_id_str is None:
            raise credentials_exception
        user_id = uuid.UUID(user_id_str)
    except (JWTError, ValueError):
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )

    return user


async def get_current_tenant_id(
    current_user: Annotated[User, Depends(get_current_user)],
) -> uuid.UUID:
    """Return the tenant_id from the authenticated user — never from the request."""
    return current_user.tenant_id


def require_role(*allowed_roles: UserRole):
    """
    Dependency factory: restrict access to users with specific roles.

    Usage:
        @router.post("/", dependencies=[Depends(require_role(UserRole.OWNER, UserRole.ADMIN))])
    """

    async def _check_role(
        current_user: Annotated[User, Depends(get_current_user)],
    ) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return _check_role


# Convenient type aliases
CurrentUser = Annotated[User, Depends(get_current_user)]
CurrentTenantId = Annotated[uuid.UUID, Depends(get_current_tenant_id)]
DbSession = Annotated[AsyncSession, Depends(get_db)]
