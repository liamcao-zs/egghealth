from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import client_ip, require_user
from app.domain.models import AppUser
from app.schemas.common import Page
from app.schemas.member import MemberCreate, MemberDTO, MemberUpdate
from app.services.member_service import MemberService

router = APIRouter(prefix="/members", tags=["members"])


@router.get("", response_model=Page[MemberDTO])
def list_members(
    page: int = Query(0, ge=0),
    size: int = Query(20, ge=1, le=100),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return MemberService(db).list(user.id, page, size)


@router.post("", response_model=MemberDTO, status_code=201)
def create_member(
    payload: MemberCreate,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return MemberService(db).create(user.id, payload, client_ip(request))


@router.get("/{member_id}", response_model=MemberDTO)
def get_member(
    member_id: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return MemberService(db).get(member_id, user.id)


@router.patch("/{member_id}", response_model=MemberDTO)
def update_member(
    member_id: str,
    payload: MemberUpdate,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    return MemberService(db).update(member_id, user.id, payload, client_ip(request))


@router.delete("/{member_id}", status_code=204)
def delete_member(
    member_id: str,
    request: Request,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    MemberService(db).delete(member_id, user.id, client_ip(request))
    return Response(status_code=204)
