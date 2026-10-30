from datetime import date, timedelta

from sqlalchemy import text

from app.core.db import engine


def _member(client, auth):
    return client.post(
        "/api/v1/members",
        json={
            "name": "加密测试",
            "relation": "SELF",
            "sex": "MALE",
            "birthYear": 1988,
        },
        headers=auth,
    ).json()


def _report_and_assessment(client, auth, member_id):
    report = client.post(
        f"/api/v1/members/{member_id}/reports",
        json={
            "examDate": "2026-10-12",
            "metrics": [
                {"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "mmol/L"}
            ],
        },
        headers=auth,
    ).json()
    result = client.post(
        f"/api/v1/reports/{report['id']}/confirm", headers=auth
    ).json()
    return report, result


def test_sensitive_columns_are_aes_gcm_ciphertext(client, auth):
    member = _member(client, auth)
    report, result = _report_and_assessment(client, auth, member["id"])
    today = date.today()
    week_start = (today - timedelta(days=today.weekday())).isoformat()
    client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={"assessmentId": result["assessmentId"], "weekStart": week_start},
        headers=auth,
    )
    with engine.connect() as conn:
        name_enc = conn.execute(
            text("SELECT name_enc FROM family_member WHERE id=:id"), {"id": member["id"]}
        ).scalar_one()
        value_enc = conn.execute(
            text("SELECT value_enc FROM report_metric WHERE report_id=:id"),
            {"id": report["id"]},
        ).scalar_one()
        trace_enc = conn.execute(
            text("SELECT trace_enc FROM risk_assessment WHERE id=:id"),
            {"id": result["assessmentId"]},
        ).scalar_one()
        explanation_enc = conn.execute(
            text(
                "SELECT explanation_enc FROM risk_finding WHERE assessment_id=:id LIMIT 1"
            ),
            {"id": result["assessmentId"]},
        ).scalar_one()
        content_enc = conn.execute(
            text("SELECT content_enc FROM health_plan_item LIMIT 1")
        ).scalar_one()
    for value in (name_enc, value_enc, trace_enc, explanation_enc, content_enc):
        assert value.startswith("v1:")
    assert "加密测试" not in name_enc
    assert "7.4" not in value_enc
    assert "空腹血糖" not in explanation_enc
    assert "燕麦" not in content_enc


def test_tampered_jwt_is_rejected(client):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.bad.signature"},
    )
    assert response.status_code == 401


def test_audit_does_not_store_health_values(client, auth):
    member = _member(client, auth)
    _report_and_assessment(client, auth, member["id"])
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT detail_json FROM audit_log WHERE detail_json IS NOT NULL")
        ).scalars()
        for detail in rows:
            assert "7.4" not in detail
            assert "空腹血糖" not in detail
