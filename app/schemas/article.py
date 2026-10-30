from __future__ import annotations

from app.schemas.common import CamelModel


class ArticleSummaryDTO(CamelModel):
    slug: str
    title: str
    summary: str
    category: str
    read_minutes: int
    published_at: str | None


class RelatedIndicatorDTO(CamelModel):
    code: str
    name: str


class ArticleDTO(ArticleSummaryDTO):
    content_md: str
    tags: list[str]
    related_indicators: list[RelatedIndicatorDTO]
    disclaimer: str
