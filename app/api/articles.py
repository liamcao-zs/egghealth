from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import require_user
from app.domain.models import AppUser
from app.schemas.article import ArticleDTO, ArticleSummaryDTO
from app.schemas.common import Page
from app.services.article_service import ArticleService

router = APIRouter(prefix="/articles", tags=["articles"])


@router.get("", response_model=Page[ArticleSummaryDTO])
def list_articles(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=80),
    page: int = Query(default=0, ge=0),
    size: int = Query(default=20, ge=1, le=50),
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    del user
    return ArticleService(db).list(category=category, q=q, page=page, size=size)


@router.get("/{slug}", response_model=ArticleDTO)
def get_article(
    slug: str,
    user: AppUser = Depends(require_user),
    db: Session = Depends(get_db),
):
    del user
    return ArticleService(db).get(slug)
