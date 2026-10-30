from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import client_ip, get_current_user
from app.domain.models import AppUser
from app.schemas.auth import LoginRequest, LoginResponse, UserDTO
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    return AuthService(db).login(payload.username, payload.password, client_ip(request))


@router.post("/logout", status_code=204)
def logout(
    request: Request,
    user: AppUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    AuthService(db).logout(user, client_ip(request))
    return Response(status_code=204)


@router.get("/me", response_model=UserDTO)
def me(user: AppUser = Depends(get_current_user)):
    return UserDTO(
        id=user.id,
        username=user.username,
        display_name=user.display_name_enc or user.username,
        role=user.role,
    )
