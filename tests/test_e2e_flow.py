from datetime import date, timedelta

from sqlalchemy import text

from app.core.db import engine


def test_full_authenticated_flow_and_isolation(client, auth, admin_headers, second_user_headers):
    # login -> member
    member_response = client.post(
        "/api/v1/members",
        json={
            "name": "端到端成员",
            "relation": "SELF",
            "sex": "MALE",
            "birthYear": 1988,
            "heightCm": 175,
            "weightKg": 72,
        },
        headers=auth,
    )
    assert member_response.status_code == 201, member_response.text
    member = member_response.json()

    # manual report -> confirm -> assessment
    report_response = client.post(
        f"/api/v1/members/{member['id']}/reports",
        json={
            "examDate": "2026-10-12",
            "institution": "市第一医院",
            "reportType": "GENERAL",
            "metrics": [
                {"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "mmol/L"},
                {"indicatorCode": "TG", "value": 2.6, "unit": "mmol/L"},
            ],
        },
        headers=auth,
    )
    assert report_response.status_code == 201, report_response.text
    report = report_response.json()
    confirm = client.post(f"/api/v1/reports/{report['id']}/confirm", headers=auth)
    assert confirm.status_code == 200, confirm.text
    assessment_id = confirm.json()["assessmentId"]
    assert assessment_id
    assert confirm.json()["overallLevel"] == "REVISIT"

    assessment = client.get(f"/api/v1/assessments/{assessment_id}", headers=auth)
    assert assessment.status_code == 200
    assert assessment.json()["findings"]
    trace = client.get(f"/api/v1/assessments/{assessment_id}/trace", headers=auth)
    assert trace.status_code == 200
    assert trace.json()["matched"]

    # trend
    trend = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "GLU_FASTING,TG", "range": "ALL"},
        headers=auth,
    )
    assert trend.status_code == 200
    assert len(trend.json()["series"]) == 2

    # plan
    week_start = date.today() + timedelta(days=(7 - date.today().weekday()) % 7 or 7)
    plan = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={
            "assessmentId": assessment_id,
            "weekStart": week_start.isoformat(),
        },
        headers=auth,
    )
    assert plan.status_code == 201, plan.text
    assert len(plan.json()["days"]) == 7

    # IDOR: second user cannot read member/report/assessment
    assert (
        client.get(
            f"/api/v1/members/{member['id']}", headers=second_user_headers
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/v1/reports/{report['id']}", headers=second_user_headers
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/v1/assessments/{assessment_id}", headers=second_user_headers
        ).status_code
        == 404
    )

    # ADMIN is isolated from health data
    assert client.get("/api/v1/members", headers=admin_headers).status_code == 403
    assert (
        client.get(
            f"/api/v1/assessments/{assessment_id}", headers=admin_headers
        ).status_code
        == 403
    )
    rules = client.get("/api/v1/admin/rules", headers=admin_headers)
    assert rules.status_code == 200
    assert len(rules.json()["items"]) == 18

    # Encrypted at rest
    with engine.connect() as conn:
        name_enc = conn.execute(
            text("SELECT name_enc FROM family_member WHERE id=:id"),
            {"id": member["id"]},
        ).scalar_one()
        value_enc = conn.execute(
            text("SELECT value_enc FROM report_metric WHERE report_id=:id LIMIT 1"),
            {"id": report["id"]},
        ).scalar_one()
    assert name_enc.startswith("v1:") and "端到端成员" not in name_enc
    assert value_enc.startswith("v1:") and "7.4" not in value_enc
