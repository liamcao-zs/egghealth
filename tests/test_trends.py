def _member(client, auth):
    response = client.post(
        "/api/v1/members",
        json={
            "name": "陈默",
            "relation": "SELF",
            "sex": "MALE",
            "birthYear": 1988,
        },
        headers=auth,
    )
    return response.json()


def _confirmed_report(client, auth, member_id, exam_date, value):
    report = client.post(
        f"/api/v1/members/{member_id}/reports",
        json={
            "examDate": exam_date,
            "institution": "市第一医院",
            "metrics": [
                {"indicatorCode": "GLU_FASTING", "value": value, "unit": "mmol/L"}
            ],
        },
        headers=auth,
    )
    assert report.status_code == 201, report.text
    confirmed = client.post(
        f"/api/v1/reports/{report.json()['id']}/confirm", headers=auth
    )
    assert confirmed.status_code == 200
    return report.json()


def test_trends_points_summary_and_range(client, auth):
    member = _member(client, auth)
    for exam_date, value in [
        ("2024-01-01", 6.8),
        ("2025-01-01", 7.1),
        ("2026-01-01", 7.4),
    ]:
        _confirmed_report(client, auth, member["id"], exam_date, value)

    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "GLU_FASTING", "range": "ALL"},
        headers=auth,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    series = body["series"][0]
    assert len(series["points"]) == 3
    assert series["points"][0]["value"] == 6.8
    assert series["summary"]["latest"] == 7.4
    assert abs(series["summary"]["delta"] - 0.3) < 0.0001
    assert series["summary"]["consecutiveAbnormal"] == 3
    assert "连续 3 次" in series["summary"]["text"]
    assert body["rangeSegments"][0]["lower"] == 3.9
    assert body["rangeSegments"][0]["upper"] == 6.1
    assert body["rangeSegments"][0]["from"] == "2024-01-01"


def test_trends_one_year_window(client, auth):
    member = _member(client, auth)
    _confirmed_report(client, auth, member["id"], "2023-01-01", 6.8)
    _confirmed_report(client, auth, member["id"], "2026-01-01", 7.4)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "GLU_FASTING", "range": "1Y"},
        headers=auth,
    )
    assert response.status_code == 200
    assert len(response.json()["series"][0]["points"]) == 1


def test_trends_empty_series_has_next_step(client, auth):
    member = _member(client, auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "GLU_FASTING", "range": "ALL"},
        headers=auth,
    )
    assert response.status_code == 200
    series = response.json()["series"][0]
    assert series["points"] == []
    assert "先录入" in series["summary"]["text"]


def test_trends_rejects_six_codes(client, auth):
    member = _member(client, auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "A,B,C,D,E,F", "range": "ALL"},
        headers=auth,
    )
    assert response.status_code == 400


def test_trends_rejects_unknown_code(client, auth):
    member = _member(client, auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "NOT_A_CODE", "range": "ALL"},
        headers=auth,
    )
    assert response.status_code == 400


def test_trends_rejects_range_with_dates(client, auth):
    member = _member(client, auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={
            "codes": "GLU_FASTING",
            "range": "1Y",
            "from": "2025-01-01",
        },
        headers=auth,
    )
    assert response.status_code == 400


def test_trends_isolated_between_users(client, auth, second_user_headers):
    member = _member(client, auth)
    response = client.get(
        f"/api/v1/members/{member['id']}/trends",
        params={"codes": "GLU_FASTING", "range": "ALL"},
        headers=second_user_headers,
    )
    assert response.status_code == 404
