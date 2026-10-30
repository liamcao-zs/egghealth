from datetime import date, timedelta


def _member(client, auth, name="陈默"):
    response = client.post(
        "/api/v1/members",
        json={
            "name": name,
            "relation": "SELF",
            "sex": "MALE",
            "birthYear": 1988,
        },
        headers=auth,
    )
    return response.json()


def _confirmed(client, auth, member_id, value):
    report = client.post(
        f"/api/v1/members/{member_id}/reports",
        json={
            "examDate": "2026-10-12",
            "metrics": [
                {"indicatorCode": "GLU_FASTING", "value": value, "unit": "mmol/L"}
            ],
        },
        headers=auth,
    ).json()
    result = client.post(
        f"/api/v1/reports/{report['id']}/confirm", headers=auth
    ).json()
    return report, result


def test_compare_two_members_and_default_top_abnormal(client, auth):
    first = _member(client, auth, "陈默")
    second = _member(client, auth, "陈建国")
    _confirmed(client, auth, first["id"], 7.4)
    _confirmed(client, auth, second["id"], 5.2)
    response = client.get(
        "/api/v1/members/compare",
        params={"memberIds": f"{first['id']},{second['id']}"},
        headers=auth,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["codes"] == ["GLU_FASTING"]
    row = body["rows"][0]
    assert row["indicatorName"] == "空腹血糖"
    values = {item["memberId"]: item for item in row["values"]}
    assert values[first["id"]]["flag"] == "H"
    assert values[first["id"]]["applicable"] is True
    assert values[second["id"]]["value"] == 5.2


def test_compare_requires_two_to_five_members(client, auth):
    first = _member(client, auth)
    response = client.get(
        "/api/v1/members/compare",
        params={"memberIds": first["id"]},
        headers=auth,
    )
    assert response.status_code == 400


def test_compare_is_isolated(client, auth, second_user_headers):
    first = _member(client, auth)
    second = _member(client, auth, "陈建国")
    response = client.get(
        "/api/v1/members/compare",
        params={"memberIds": f"{first['id']},{second['id']}"},
        headers=second_user_headers,
    )
    assert response.status_code == 404


def test_member_summary_counts_and_today_plan(client, auth):
    member = _member(client, auth)
    report, assessment = _confirmed(client, auth, member["id"], 7.4)
    today = date.today()
    week_start = (today - timedelta(days=today.weekday())).isoformat()
    plan = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={"assessmentId": assessment["assessmentId"], "weekStart": week_start},
        headers=auth,
    )
    assert plan.status_code == 201, plan.text

    summary = client.get(
        f"/api/v1/members/{member['id']}/summary", headers=auth
    )
    assert summary.status_code == 200, summary.text
    body = summary.json()
    assert body["member"]["name"] == "陈默"
    assert body["latestReport"]["id"] == report["id"]
    assert body["latestReport"]["abnormalCount"] >= 1
    assert body["latestAssessment"]["overallLevel"] == "REVISIT"
    assert body["counts"] == {"reports": 1, "assessments": 1, "plans": 1}
    assert body["planToday"]["total"] == 2
