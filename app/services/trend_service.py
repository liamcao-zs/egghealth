from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import DomainError
from app.domain.models import Indicator, Report, ReportMetric
from app.domain.values import flag_for
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.member_repo import MemberRepository
from app.schemas.trend import (
    RangeSegmentDTO,
    TrendPointDTO,
    TrendResponseDTO,
    TrendSeriesDTO,
    TrendSummaryDTO,
)


def _format_delta(value: float) -> str:
    return f"{abs(value):.4f}".rstrip("0").rstrip(".")


class TrendService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.members = MemberRepository(db)
        self.indicators = IndicatorRepository(db)

    def get(
        self,
        member_id: str,
        owner_id: str,
        *,
        codes: list[str],
        range_key: str,
        date_from: str | None,
        date_to: str | None,
    ) -> TrendResponseDTO:
        member = self.members.get_owned(member_id, owner_id)
        if member is None:
            raise DomainError("MEMBER_NOT_FOUND", "成员不存在或无权访问。", 404)
        unique_codes = list(dict.fromkeys(code.upper() for code in codes if code.strip()))
        if not 1 <= len(unique_codes) <= 5:
            raise DomainError("VALIDATION_ERROR", "请选择 1–5 个指标。", 400)
        found = {item.code: item for item in self.indicators.get_by_codes(unique_codes)}
        bad = [code for code in unique_codes if code not in found or not found[code].enabled]
        if bad:
            raise DomainError(
                "VALIDATION_ERROR",
                f"指标不存在或已停用：{', '.join(bad)}",
                400,
            )
        if (date_from or date_to) and range_key != "ALL":
            raise DomainError(
                "VALIDATION_ERROR", "range 与 from/to 不能同时使用。", 400
            )
        if not date_from:
            if range_key == "1Y":
                date_from = (date.today() - timedelta(days=365)).isoformat()
            elif range_key == "3Y":
                date_from = (date.today() - timedelta(days=365 * 3)).isoformat()

        stmt = (
            select(ReportMetric, Report, Indicator)
            .join(Report, Report.id == ReportMetric.report_id)
            .join(Indicator, Indicator.id == ReportMetric.indicator_id)
            .where(
                Report.member_id == member.id,
                Report.status == "CONFIRMED",
                Indicator.code.in_(unique_codes),
            )
            .order_by(Report.exam_date.asc(), ReportMetric.line_no.asc())
        )
        if date_from:
            stmt = stmt.where(Report.exam_date >= date_from)
        if date_to:
            stmt = stmt.where(Report.exam_date <= date_to)

        points_by_code: dict[str, list[TrendPointDTO]] = {code: [] for code in unique_codes}
        for metric, report, indicator in self.db.execute(stmt):
            try:
                value = float(metric.value_enc)
            except (TypeError, ValueError):
                continue
            flag = metric.flag_override or flag_for(
                value, None, metric.ref_lower, metric.ref_upper
            )
            points_by_code[indicator.code].append(
                TrendPointDTO(
                    date=report.exam_date,
                    value=value,
                    flag=flag,
                    ref_lower=metric.ref_lower,
                    ref_upper=metric.ref_upper,
                )
            )

        series = []
        segments: list[RangeSegmentDTO] = []
        for code in unique_codes:
            indicator = found[code]
            points = points_by_code[code]
            points.sort(key=lambda point: point.date)
            latest = points[-1] if points else None
            previous = points[-2] if len(points) >= 2 else None
            consecutive = 0
            last_abnormal_direction = ""
            for point in reversed(points):
                if point.flag in {"H", "L"}:
                    consecutive += 1
                    last_abnormal_direction = point.flag
                else:
                    break
            if not points:
                text = "还没有该指标的记录。先录入一份报告，或换一个指标。"
            else:
                parts = []
                if previous and latest:
                    delta = latest.value - previous.value
                    action = "上升" if delta > 0 else "下降" if delta < 0 else "持平"
                    if delta == 0:
                        parts.append(f"与 {previous.date[:7]} 持平")
                    else:
                        unit = indicator.default_unit or ""
                        parts.append(
                            f"较 {previous.date[:7]} {action} {_format_delta(delta)} {unit}".rstrip()
                        )
                if consecutive >= 2 and last_abnormal_direction:
                    parts.append(
                        f"已连续 {consecutive} 次{'高于参考上限' if last_abnormal_direction == 'H' else '低于参考下限'}"
                    )
                elif latest and latest.flag == "N":
                    parts.append("最近一次在参考区间内")
                elif latest and latest.flag == "H":
                    parts.append("最近一次高于参考上限")
                elif latest and latest.flag == "L":
                    parts.append("最近一次低于参考下限")
                text = "；".join(parts) if parts else "记录已加载。"
            series.append(
                TrendSeriesDTO(
                    indicator_code=code,
                    indicator_name=indicator.name,
                    unit=indicator.default_unit or "",
                    points=points,
                    summary=TrendSummaryDTO(
                        latest=latest.value if latest else None,
                        latest_date=latest.date if latest else None,
                        delta=(latest.value - previous.value) if latest and previous else None,
                        delta_from=previous.date if previous else None,
                        consecutive_abnormal=consecutive,
                        text=text,
                    ),
                )
            )
            current: RangeSegmentDTO | None = None
            for point in points:
                if point.ref_lower is None and point.ref_upper is None:
                    continue
                if (
                    current is None
                    or current.lower != point.ref_lower
                    or current.upper != point.ref_upper
                ):
                    if current is not None:
                        current.to_date = point.date
                    current = RangeSegmentDTO(
                        indicator_code=code,
                        from_date=point.date,
                        to_date=None,
                        lower=point.ref_lower,
                        upper=point.ref_upper,
                    )
                    segments.append(current)
        return TrendResponseDTO(
            member_id=member.id,
            series=series,
            range_segments=segments,
        )
