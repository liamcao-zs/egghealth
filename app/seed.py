from __future__ import annotations

import json
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.time import utc_now_iso
from app.agents.conditions import parse_condition
from app.articles_data import ARTICLES
from app.domain.models import (
    Article,
    FamilyMember,
    Indicator,
    ReferenceRange,
    Report,
    ReportMetric,
    RiskRule,
)
from app.domain.values import age_at, range_text, resolve_reference
from app.repositories.indicator_repo import IndicatorRepository
from app.rules_data import RULES, RULE_VERSION
from app.seed_data import DEMO_DATES, DEMO_SERIES, INDICATORS
from app.services.auth_service import ensure_user

logger = logging.getLogger(__name__)

DEMO_MEMBERS = [
    {
        "name": "陈默",
        "relation": "SELF",
        "sex": "MALE",
        "birth_year": 1988,
        "height": 175,
        "weight": 72,
        "pregnancy": None,
        "notes": "演示数据：本人",
    },
    {
        "name": "陈建国",
        "relation": "FATHER",
        "sex": "MALE",
        "birth_year": 1958,
        "height": 170,
        "weight": 68,
        "pregnancy": None,
        "notes": "演示数据：父亲",
    },
    {
        "name": "王秀兰",
        "relation": "MOTHER",
        "sex": "FEMALE",
        "birth_year": 1963,
        "height": 158,
        "weight": 58,
        "pregnancy": None,
        "notes": "演示数据：母亲",
    },
]


def seed_users(db: Session) -> None:
    settings = get_settings()
    if settings.demo_data or settings.app_env != "prod":
        ensure_user(db, "demo", "Demo@2026", "USER", "陈默")
        ensure_user(db, "admin", "Admin@2026", "ADMIN", "管理员")
        db.commit()


def seed_indicators(db: Session) -> None:
    existing = {item.code for item in db.scalars(select(Indicator))}
    if existing:
        return
    for order, item in enumerate(INDICATORS):
        indicator = Indicator(
            code=item["code"],
            name=item["name"],
            aliases_json=json.dumps(item.get("aliases", []), ensure_ascii=False),
            category=item["category"],
            default_unit=item.get("unit") or "",
            value_type=item.get("value_type", "NUMERIC"),
            precision=item.get("precision", 2),
            enabled=True,
            description=item.get("description"),
            sort_order=order,
        )
        db.add(indicator)
        db.flush()
        for sex, lower, upper, pregnancy in item.get("ranges", []):
            db.add(
                ReferenceRange(
                    indicator_id=indicator.id,
                    sex=sex,
                    age_min=0,
                    age_max=120,
                    pregnancy=pregnancy,
                    lower_value=lower,
                    upper_value=upper,
                    lower_inclusive=True,
                    upper_inclusive=True,
                    unit=item.get("unit") or "",
                    source="示例参考区间（需按实验室报告复核）",
                    effective_from="2000-01-01",
                )
            )
    db.commit()


def seed_rules(db: Session) -> None:
    if db.scalar(select(RiskRule)):
        return
    for item in RULES:
        parse_condition(item["when"])
        if item["critical"] and item["severity"] != "SEE_DOCTOR":
            raise ValueError(f"critical rule must be SEE_DOCTOR: {item['code']}")
        db.add(
            RiskRule(
                version=RULE_VERSION,
                code=item["code"],
                name=item["name"],
                priority=item["priority"],
                severity=item["severity"],
                critical=bool(item["critical"]),
                scope=item.get("scope", "METRIC"),
                condition_json=json.dumps(item["when"], ensure_ascii=False),
                explain_template=item["explain"],
                action_template=item["action"],
                source_ref=item["source"],
                enabled=True,
            )
        )
    db.commit()


def seed_demo_members(db: Session) -> None:
    settings = get_settings()
    if not settings.demo_data:
        return
    from app.domain.models import AppUser

    demo = db.scalar(select(AppUser).where(AppUser.username == "demo"))
    if demo is None:
        return
    existing = db.scalar(select(FamilyMember).where(FamilyMember.owner_id == demo.id))
    if existing is not None:
        return
    for item in DEMO_MEMBERS:
        db.add(
            FamilyMember(
                owner_id=demo.id,
                name_enc=item["name"],
                relation=item["relation"],
                sex=item["sex"],
                birth_year=item["birth_year"],
                height_cm_enc=str(item["height"]),
                weight_kg_enc=str(item["weight"]),
                pregnancy_status=item["pregnancy"],
                notes_enc=item["notes"],
                status="ACTIVE",
                created_at=utc_now_iso(),
                updated_at=utc_now_iso(),
            )
        )
    db.commit()


def seed_demo_reports(db: Session) -> None:
    settings = get_settings()
    if not settings.demo_data:
        return
    from app.domain.models import AppUser

    demo = db.scalar(select(AppUser).where(AppUser.username == "demo"))
    if demo is None:
        return
    members = list(
        db.scalars(
            select(FamilyMember).where(
                FamilyMember.owner_id == demo.id, FamilyMember.status == "ACTIVE"
            )
        )
    )
    if not members:
        return
    if db.scalar(select(Report).where(Report.member_id.in_([m.id for m in members]))):
        return

    indicator_repo = IndicatorRepository(db)
    by_code = {item.code: item for item in indicator_repo.list(enabled=True)}
    for member in members:
        series = DEMO_SERIES.get(member.name_enc)
        if not series:
            continue
        for index, exam_date in enumerate(DEMO_DATES):
            report = Report(
                member_id=member.id,
                exam_date=exam_date,
                institution_enc="市第一医院体检中心（演示）",
                report_type="GENERAL",
                source="MANUAL",
                status="CONFIRMED",
                note_enc="合成演示数据，不包含真实患者信息。",
                confirmed_at=f"{exam_date}T00:00:00Z",
                created_at=f"{exam_date}T08:00:00Z",
                updated_at=f"{exam_date}T08:00:00Z",
            )
            db.add(report)
            db.flush()
            age = age_at(member.birth_year, exam_date)
            line_no = 1
            for code, values in series.items():
                indicator = by_code.get(code)
                if indicator is None:
                    continue
                value = values[index]
                interval = resolve_reference(
                    indicator_repo.ranges(indicator.id),
                    sex=member.sex,
                    age=age,
                    pregnancy=member.pregnancy_status,
                    exam_date=exam_date,
                )
                metric = ReportMetric(
                    report_id=report.id,
                    indicator_id=indicator.id,
                    line_no=line_no,
                    raw_name_enc=indicator.name,
                    value_enc=str(value),
                    unit=indicator.default_unit,
                    ref_lower=interval.lower if interval else None,
                    ref_upper=interval.upper if interval else None,
                    ref_text=range_text(
                        interval.lower,
                        interval.upper,
                        interval.lower_inclusive,
                        interval.upper_inclusive,
                    )
                    if interval
                    else None,
                    ocr_confidence=1.0,
                    corrected=False,
                    created_at=f"{exam_date}T08:00:00Z",
                )
                db.add(metric)
                line_no += 1
    db.commit()


def seed_articles(db: Session) -> None:
    existing = {item.slug for item in db.scalars(select(Article))}
    for article in ARTICLES:
        if article["slug"] in existing:
            continue
        db.add(
            Article(
                slug=article["slug"],
                title=article["title"],
                summary=article["summary"],
                content_md=article["content_md"],
                category=article["category"],
                tags_json=json.dumps(article.get("tags", []), ensure_ascii=False),
                status="PUBLISHED",
                published_at="2026-10-01T00:00:00Z",
                created_at=utc_now_iso(),
                updated_at=utc_now_iso(),
            )
        )
    db.commit()


def seed_demo_assessments(db: Session) -> None:
    settings = get_settings()
    if not settings.demo_data:
        return
    from sqlalchemy.orm import selectinload

    from app.domain.models import AppUser, RiskAssessment
    from app.services.risk_service import RiskService

    demo = db.scalar(select(AppUser).where(AppUser.username == "demo"))
    if demo is None:
        return
    member_ids = list(
        db.scalars(select(FamilyMember.id).where(FamilyMember.owner_id == demo.id))
    )
    if not member_ids:
        return
    reports = list(
        db.scalars(
            select(Report)
            .where(
                Report.member_id.in_(member_ids),
                Report.status == "CONFIRMED",
            )
            .order_by(Report.exam_date.asc())
            .options(selectinload(Report.metrics).selectinload(ReportMetric.indicator))
        )
    )
    for report in reports:
        existing = db.scalar(
            select(RiskAssessment).where(RiskAssessment.report_id == report.id)
        )
        if existing is not None:
            continue
        try:
            RiskService(db).assess(report)
        except Exception:
            logger.exception("demo assessment failed report=%s", report.id)
            db.rollback()


def seed_demo_plans(db: Session) -> None:
    settings = get_settings()
    if not settings.demo_data:
        return
    from datetime import date, timedelta

    from app.domain.models import AppUser, HealthPlan, RiskAssessment
    from app.services.plan_service import PlanService

    demo = db.scalar(select(AppUser).where(AppUser.username == "demo"))
    if demo is None:
        return
    members = list(
        db.scalars(
            select(FamilyMember).where(
                FamilyMember.owner_id == demo.id,
                FamilyMember.status == "ACTIVE",
            )
        )
    )
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    for member in members:
        assessment = db.scalar(
            select(RiskAssessment)
            .where(RiskAssessment.member_id == member.id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )
        if assessment is None:
            continue
        existing = db.scalar(
            select(HealthPlan).where(
                HealthPlan.member_id == member.id,
                HealthPlan.week_start == week_start.isoformat(),
                HealthPlan.status != "ARCHIVED",
            )
        )
        if existing is not None:
            continue
        try:
            PlanService(db).generate(
                member.id, demo.id, assessment.id, week_start, force=False
            )
        except Exception:
            logger.exception("demo plan failed member=%s", member.id)
            db.rollback()


def seed_all(db: Session) -> None:
    seed_users(db)
    seed_indicators(db)
    seed_rules(db)
    seed_articles(db)
    seed_demo_members(db)
    seed_demo_reports(db)
    seed_demo_assessments(db)
    seed_demo_plans(db)
    logger.info("seed complete")
