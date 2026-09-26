"""Tenant context middleware — extracts tenant information for logging/auditing."""

import uuid
from contextvars import ContextVar
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

# Context variable for the current tenant — useful for logging/auditing
current_tenant_id_var: ContextVar[uuid.UUID | None] = ContextVar(
    "current_tenant_id", default=None
)


class TenantContextMiddleware(BaseHTTPMiddleware):
    """
    Middleware that sets the tenant context variable from the JWT.

    Note: The actual tenant isolation is enforced in the dependencies layer,
    not here. This middleware is purely for observability / logging convenience.
    """

    async def dispatch(self, request: Request, call_next):
        # Tenant context will be set by the dependency layer
        response = await call_next(request)
        return response
