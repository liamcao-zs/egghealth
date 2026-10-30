import pytest
from sqlalchemy import select

from app.core.db import SessionLocal
from app.domain.models import ReportMetric


def _member(client, auth, *, sex="MALE", birth_year=1988):
    response = client.post(
        "/api/v1/members",
        json={
            "name": "测试成员",
            "relation": "SELF",
            "sex": sex,
            "birthYear": birth_year,
        },
        headers=auth,
    )
    assert response.status_code == 201, response.text
    return response.json()


def _draft(client, auth, member_id, metrics, exam_date="2026-10-12"):
    response = client.post(
        f"/api/v1/members/{member_id}/reports",
        json={"examDate": exam_date, "institution": "测试医院", "metrics": metrics},
        headers=auth,
    )
    assert response.status_code == 201, response.text
    return response.json()


def _confirm(client, auth, report_id):
    response = client.post(f"/api/v1/reports/{report_id}/confirm", headers=auth)
    assert response.status_code == 200, response.text
    return response.json()


def _glucose(value):
    return [{"indicatorCode": "GLU_FASTING", "value": value, "unit": "mmol/L"}]


@pytest.mark.parametrize(
    "value,expected",
    [
        (5.2, "NORMAL"),
        (6.99, "ATTENTION"),
        (7.0, "REVISIT"),
        (11.09, "REVISIT"),
        (11.1, "SEE_DOCTOR"),
    ],
)
def test_glucose_thresholds(client, auth, value, expected):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(value))
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == expected
    assert result["assessmentId"]
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    )
    assert assessment.status_code == 200
    body = assessment.json()
    assert body["ruleSetVersion"] == "lite-2026.11"
    assert body["disclaimer"].startswith("本系统用于健康信息整理")
    if expected == "NORMAL":
        assert body["findings"] == []
    else:
        assert any(item["ruleCode"].startswith("GLU_FASTING") for item in body["findings"])


def test_critical_glucose_forces_see_doctor(client, auth):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(11.1))
    result = _confirm(client, auth, report["id"])
    assert result["critical"] is True
    assert result["overallLevel"] == "SEE_DOCTOR"
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    finding = next(
        item for item in assessment["findings"] if item["ruleCode"] == "GLU_FASTING_GE_11_1"
    )
    assert finding["critical"] is True
    assert "11.1" in finding["explanation"]


def test_low_confidence_does_not_downgrade_critical(client, auth):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(11.1))
    with SessionLocal() as db:
        metric = db.scalar(
            select(ReportMetric).where(ReportMetric.report_id == report["id"])
        )
        assert metric is not None
        metric.ocr_confidence = 0.5
        db.commit()
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == "SEE_DOCTOR"
    assert result["critical"] is True
    assert result["needsReview"] is True


def test_trace_has_rule_facts_and_confidence(client, auth):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(7.4))
    result = _confirm(client, auth, report["id"])
    trace = client.get(
        f"/api/v1/assessments/{result['assessmentId']}/trace", headers=auth
    )
    assert trace.status_code == 200
    body = trace.json()
    assert body["ruleSetVersion"] == "lite-2026.11"
    assert any(item["ruleCode"] == "GLU_FASTING_7_11" for item in body["matched"])
    assert set(body["confidenceComponents"]) == {
        "completeness",
        "ocrQuality",
        "ruleCoverage",
        "rangeSpecificity",
        "historyAvailability",
    }
    assert body["inputHash"]
    assert body["notMatchedTop"]


def test_assessment_idempotent_and_force(client, auth):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(7.4))
    first = _confirm(client, auth, report["id"])
    again = _confirm(client, auth, report["id"])
    assert first["assessmentId"] == again["assessmentId"]

    same = client.post(f"/api/v1/reports/{report['id']}/assess", headers=auth)
    assert same.status_code == 200
    assert same.json()["id"] == first["assessmentId"]

    forced = client.post(
        f"/api/v1/reports/{report['id']}/assess?force=true", headers=auth
    )
    assert forced.status_code == 200
    assert forced.json()["id"] != first["assessmentId"]


def test_comorbidity_context_female_uric_acid(client, auth):
    member = _member(client, auth, sex="FEMALE", birth_year=1963)
    report = _draft(
        client,
        auth,
        member["id"],
        [{"indicatorCode": "UA", "value": 500, "unit": "µmol/L"}],
    )
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == "SEE_DOCTOR"
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    assert any(item["ruleCode"] == "UA_FEMALE_GE_480" for item in assessment["findings"])


def test_combination_metabolic_cluster(client, auth):
    member = _member(client, auth)
    report = _draft(
        client,
        auth,
        member["id"],
        [
            {"indicatorCode": "SBP", "value": 150, "unit": "mmHg"},
            {"indicatorCode": "GLU_FASTING", "value": 6.5, "unit": "mmol/L"},
            {"indicatorCode": "TG", "value": 2.0, "unit": "mmol/L"},
        ],
    )
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == "REVISIT"
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    codes = {item["ruleCode"] for item in assessment["findings"]}
    assert "METABOLIC_CLUSTER" in codes
    assert "BP_REVISIT_140_90" in codes


def test_trend_rule_three_consecutive_high(client, auth):
    member = _member(client, auth)
    for exam_date, value in [
        ("2024-06-12", 6.5),
        ("2025-07-08", 7.1),
        ("2026-10-12", 7.4),
    ]:
        report = _draft(
            client, auth, member["id"], _glucose(value), exam_date=exam_date
        )
        result = _confirm(client, auth, report["id"])
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    codes = {item["ruleCode"] for item in assessment["findings"]}
    assert "GLU_FASTING_7_11" in codes
    assert any("连续" in item["explanation"] for item in assessment["findings"])
    trace = client.get(
        f"/api/v1/assessments/{result['assessmentId']}/trace", headers=auth
    ).json()
    assert any(
        item["ruleCode"] == "GLU_CONSECUTIVE_3" for item in trace["matched"]
    )


def test_duplicate_conflict_marks_unknown_not_normal(client, auth):
    member = _member(client, auth)
    report = _draft(
        client,
        auth,
        member["id"],
        [
            {"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "mmol/L"},
            {"indicatorCode": "GLU_FASTING", "value": 6.0, "unit": "mmol/L"},
        ],
    )
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == "UNKNOWN"
    assert result["needsReview"] is True
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    assert any(item["ruleCode"] == "DATA_QUALITY" for item in assessment["findings"])
    assert all(item["level"] != "NORMAL" for item in assessment["findings"])


def test_assessment_isolation(client, auth, second_user_headers):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(7.4))
    result = _confirm(client, auth, report["id"])
    response = client.get(
        f"/api/v1/assessments/{result['assessmentId']}",
        headers=second_user_headers,
    )
    assert response.status_code == 404


def test_unknown_unit_is_unknown_not_normal(client, auth):
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(7.4))
    with SessionLocal() as db:
        metric = db.scalar(
            select(ReportMetric).where(ReportMetric.report_id == report["id"])
        )
        assert metric is not None
        metric.unit = "bananas"
        db.commit()
    result = _confirm(client, auth, report["id"])
    assert result["overallLevel"] == "UNKNOWN"
    assert result["needsReview"] is True


def test_enabled_admin_advice_overrides_action_text(client, auth, admin_headers):
    created = client.post(
        "/api/v1/admin/advice",
        json={
            "level": "REVISIT",
            "title": "复查建议",
            "bodyMd": "这是后台维护的复查建议，请携带既往报告。",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201, created.text
    member = _member(client, auth)
    report = _draft(client, auth, member["id"], _glucose(7.4))
    result = _confirm(client, auth, report["id"])
    assessment = client.get(
        f"/api/v1/assessments/{result['assessmentId']}", headers=auth
    ).json()
    finding = next(
        item for item in assessment["findings"] if item["ruleCode"] == "GLU_FASTING_7_11"
    )
    assert finding["action"] == "这是后台维护的复查建议，请携带既往报告。"
