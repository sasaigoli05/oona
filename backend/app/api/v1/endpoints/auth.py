from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_org, get_current_user
from app.core.security import create_access_token, verify_password
from app.models import Organization, User
from app.schemas import LoginRequest, SessionOut, Token

router = APIRouter()


@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is disabled")
    return Token(access_token=create_access_token(user.id, {"org": user.organization_id}))


@router.get("/session", response_model=SessionOut)
def session(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
) -> SessionOut:
    return SessionOut(user=user, organization=org)
