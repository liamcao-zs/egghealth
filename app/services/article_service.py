from __future__ import annotations

import json
import re

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.domain.models import Article, Indicator
from app.schemas.article import (
    ArticleDTO,
    ArticleSummaryDTO,
    RelatedIndicatorDTO,
)
from app.schemas.common import Page

DISCLAIMER = "本文用于健康科普与信息整理，不构成诊断或治疗建议。"

_TAG_RE = re.compile(r"<[^>]+>")


def sanitize_markdown(text: str) -> str:
    """The frontend renders plain React text; strip raw HTML anyway."""
    cleaned = _TAG_RE.sub("", text)
    return cleaned.replace("javascript:", "")


def read_minutes(content: str) -> int:
    return max(2, min(20, len(content) // 400 + 1))


def _tags(article: Article) -> list[str]:
    try:
        return json.loads(article.tags_json) if article.tags_json else []
    except ValueError:
        return []


class ArticleService:
    def __init__(self, db: Session) -> None:
        self.db = db

    @staticmethod
    def _summary(article: Article) -> ArticleSummaryDTO:
        return ArticleSummaryDTO(
            slug=article.slug,
            title=article.title,
            summary=article.summary,
            category=article.category,
            read_minutes=read_minutes(article.content_md),
            published_at=article.published_at,
        )

    def list(
        self,
        *,
        category: str | None,
        q: str | None,
        page: int,
        size: int,
    ) -> Page[ArticleSummaryDTO]:
        page = max(0, page)
        size = min(max(size, 1), 50)
        conditions = [Article.status == "PUBLISHED"]
        if category:
            conditions.append(Article.category == category)
        if q:
            pattern = f"%{q.strip()}%"
            conditions.append(
                or_(Article.title.like(pattern), Article.summary.like(pattern))
            )
        total = int(
            self.db.scalar(select(func.count(Article.id)).where(*conditions)) or 0
        )
        rows = list(
            self.db.scalars(
                select(Article)
                .where(*conditions)
                .order_by(Article.published_at.desc(), Article.title.asc())
                .offset(page * size)
                .limit(size)
            )
        )
        return Page[ArticleSummaryDTO](
            items=[self._summary(item) for item in rows],
            page=page,
            size=size,
            total=total,
            total_pages=(total + size - 1) // size,
        )

    def get(self, slug: str) -> ArticleDTO:
        article = self.db.scalar(
            select(Article).where(
                Article.slug == slug, Article.status == "PUBLISHED"
            )
        )
        if article is None:
            raise DomainError("ARTICLE_NOT_FOUND", "文章不存在。", 404)
        tags = _tags(article)
        indicators = list(
            self.db.scalars(select(Indicator).where(Indicator.code.in_(tags)))
        )
        return ArticleDTO(
            **self._summary(article).model_dump(),
            content_md=sanitize_markdown(article.content_md),
            tags=tags,
            related_indicators=[
                RelatedIndicatorDTO(code=item.code, name=item.name)
                for item in indicators
            ],
            disclaimer=DISCLAIMER,
        )
