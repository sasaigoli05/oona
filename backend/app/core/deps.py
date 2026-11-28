"""Shared FastAPI dependencies: the current user and their organisation scope.

Every list endpoint filters on `current_user.organization_id`. Tenancy is not
optional, so it lives in a dependency rather than in each handler.
"""
from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models import Organization, User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user = db.get(User, payload["sub"])
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found or inactive")
    return user


def get_current_org(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Organization:
    org = db.get(Organization, user.organization_id)
    if not org:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organisation not found")
    return org


def require_module(key: str):
    """Guard a route behind a module the tenant has switched on."""

    def _check(org: Organization = Depends(get_current_org)) -> Organization:
        if not org.module_enabled(key):
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Module '{key}' is not enabled")
        return org

    return _check
