from sqlalchemy import text

from app.core.db import engine
from app.domain.values import flag_for, normalize_unit, resolve_reference, to_canonical


def _member(client, auth, **overrides):
    body = {
        "name": "陈默",
        "relation": "SELF",
        "sex": "MALE",
        "birthYear": 1988,
        "heightCm": 175,
        "weightKg": 72,
    }
    body.update(overrides)
    response = client.post("/api/v1/members", json=body, headers=auth)
    assert response.status_code == 201, response.text
    return response.json()


def _report_body(**overrides):
    body = {
        "examDate": "2026-10-12",
        "institution": "市第一医院",
        "reportType": "GENERAL",
        "note": "年度体检",
        "metrics": [
            {
                "indicatorCode": "GLU_FASTING",
                "value": 7.4,
                "unit": "mmol/L",
            },
            {
                "indicatorCode": "TG",
                "value": 2.6,
                "unit": "mmol/L",
            },
        ],
    }
    body.update(overrides)
    return body


def test_indicators_are_seeded(client, auth):
    response = client.get("/api/v1/indicators", headers=auth)
    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) >= 25
    assert any(item["code"] == "GLU_FASTING" for item in items)


def test_reference_range_uses_sex_and_exam_date(client, auth):
    member = _member(client, auth)
    indicators = client.get("/api/v1/indicators?q=ALT", headers=auth).json()["items"]
    alt = next(item for item in indicators if item["code"] == "ALT")
    response = client.get(
        f"/api/v1/indicators/{alt['id']}/range?memberId={member['id']}&examDate=2026-10-12",
        headers=auth,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["present"] is True
    assert body["lower"] == 9
    assert body["upper"] == 50


def test_create_report_computes_flags_and_encrypts_value(client, auth):
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    )
    assert response.status_code == 201, response.text
    report = response.json()
    assert report["status"] == "DRAFT"
    assert report["metricCount"] == 2
    assert report["abnormalCount"] == 2
    glucose = next(item for item in report["metrics"] if item["indicatorCode"] == "GLU_FASTING")
    assert glucose["flag"] == "H"
    assert glucose["refLower"] == 3.9
    assert glucose["refUpper"] == 6.1
    assert glucose["displayValue"] == "7.4"

    with engine.connect() as conn:
        raw = conn.execute(
            text("SELECT value_enc FROM report_metric WHERE report_id=:id LIMIT 1"),
            {"id": report["id"]},
        ).scalar_one()
    assert raw.startswith("v1:")
    assert "7.4" not in raw


def test_unit_conversion_mg_dl_to_mmol(client, auth):
    member = _member(client, auth)
    body = _report_body(
        metrics=[
            {
                "indicatorCode": "GLU_FASTING",
                "value": 133,
                "unit": "mg/dL",
                "refLower": None,
                "refUpper": None,
            }
        ]
    )
    response = client.post(
        f"/api/v1/members/{member['id']}/reports", json=body, headers=auth
    )
    assert response.status_code == 201, response.text
    metric = response.json()["metrics"][0]
    assert metric["unit"] == "mmol/L"
    assert abs(metric["value"] - 7.38) < 0.01


def test_unknown_unit_rejected_for_manual_entry(client, auth):
    member = _member(client, auth)
    body = _report_body(
        metrics=[{"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "bananas"}]
    )
    response = client.post(
        f"/api/v1/members/{member['id']}/reports", json=body, headers=auth
    )
    assert response.status_code == 422
    assert response.json()["code"] == "UNIT_UNSUPPORTED"


def test_text_metric_is_supported(client, auth):
    member = _member(client, auth)
    body = _report_body(
        metrics=[{"indicatorCode": "URINE_PROTEIN", "valueText": "阴性"}]
    )
    response = client.post(
        f"/api/v1/members/{member['id']}/reports", json=body, headers=auth
    )
    assert response.status_code == 201, response.text
    metric = response.json()["metrics"][0]
    assert metric["valueText"] == "阴性"
    assert metric["flag"] == "N"


def test_future_exam_date_rejected(client, auth):
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/reports",
        json=_report_body(examDate="2099-01-01"),
        headers=auth,
    )
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_empty_metrics_rejected(client, auth):
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/reports",
        json=_report_body(metrics=[]),
        headers=auth,
    )
    assert response.status_code == 400


def test_confirm_report_and_idempotency(client, auth):
    member = _member(client, auth)
    report = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    ).json()
    confirm = client.post(f"/api/v1/reports/{report['id']}/confirm", headers=auth)
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "CONFIRMED"
    again = client.post(f"/api/v1/reports/{report['id']}/confirm", headers=auth)
    assert again.status_code == 200
    assert again.json()["status"] == "CONFIRMED"

    edit = client.patch(
        f"/api/v1/reports/{report['id']}", json={"note": "x"}, headers=auth
    )
    assert edit.status_code == 409
    assert edit.json()["code"] == "REPORT_NOT_DRAFT"


def test_report_list_filters_and_order(client, auth):
    member = _member(client, auth)
    first = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    ).json()
    second = client.post(
        f"/api/v1/members/{member['id']}/reports",
        json=_report_body(examDate="2025-01-01"),
        headers=auth,
    ).json()
    client.post(f"/api/v1/reports/{first['id']}/confirm", headers=auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/reports?status=CONFIRMED", headers=auth
    )
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == first["id"]

    all_reports = client.get(
        f"/api/v1/members/{member['id']}/reports", headers=auth
    ).json()
    assert [item["id"] for item in all_reports["items"]] == [first["id"], second["id"]]


def test_report_isolation_between_users(client, auth, second_user_headers):
    member = _member(client, auth)
    report = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    ).json()
    response = client.get(f"/api/v1/reports/{report['id']}", headers=second_user_headers)
    assert response.status_code == 404


def test_confirmed_report_requires_explicit_delete(client, auth):
    member = _member(client, auth)
    report = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    ).json()
    client.post(f"/api/v1/reports/{report['id']}/confirm", headers=auth)
    response = client.delete(f"/api/v1/reports/{report['id']}", headers=auth)
    assert response.status_code == 409
    confirmed = client.delete(
        f"/api/v1/reports/{report['id']}?confirm=true", headers=auth
    )
    assert confirmed.status_code == 204


def test_flag_boundaries_and_units():
    assert flag_for(6.1, None, 3.9, 6.1) == "N"
    assert flag_for(6.11, None, 3.9, 6.1) == "H"
    assert flag_for(3.89, None, 3.9, 6.1) == "L"
    assert flag_for(None, "阴性", None, None) == "N"
    assert flag_for(None, "阳性", None, None) == "H"
    assert normalize_unit("umol/L") == "µmol/L"
    value, unit, uncertain = to_canonical("HGB", 15, "g/dL", "g/L")
    assert value == 150
    assert unit == "g/L"
    assert uncertain is False


def test_manual_flag_override_is_preserved(client, auth):
    member = _member(client, auth)
    body = _report_body(
        metrics=[
            {
                "indicatorCode": "GLU_FASTING",
                "value": 7.4,
                "unit": "mmol/L",
                "flag": "N",
            }
        ]
    )
    report = client.post(
        f"/api/v1/members/{member['id']}/reports", json=body, headers=auth
    ).json()
    metric = report["metrics"][0]
    assert metric["flag"] == "N"
    assert metric["flagOverridden"] is True
    assert report["abnormalCount"] == 0


def test_confirmed_report_can_be_revised(client, auth):
    member = _member(client, auth)
    original = client.post(
        f"/api/v1/members/{member['id']}/reports", json=_report_body(), headers=auth
    ).json()
    client.post(f"/api/v1/reports/{original['id']}/confirm", headers=auth)
    revision = client.post(
        f"/api/v1/reports/{original['id']}/revisions", headers=auth
    )
    assert revision.status_code == 201, revision.text
    body = revision.json()
    assert body["status"] == "DRAFT"
    assert body["id"] != original["id"]
    assert body["metricCount"] == 2
    with engine.connect() as conn:
        legacy = conn.execute(
            text("SELECT supersedes_report_id FROM report WHERE id=:id"),
            {"id": body["id"]},
        ).scalar_one()
    assert legacy == original["id"]
    still = client.get(f"/api/v1/reports/{original['id']}", headers=auth)
    assert still.json()["status"] == "CONFIRMED"
