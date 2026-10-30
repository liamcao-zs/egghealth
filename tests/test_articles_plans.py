from datetime import date, timedelta


def _member(client, auth, **overrides):
    body = {
        "name": "陈默",
        "relation": "SELF",
        "sex": "MALE",
        "birthYear": 1988,
    }
    body.update(overrides)
    return client.post("/api/v1/members", json=body, headers=auth).json()


def _confirmed(client, auth, member_id, metrics, exam_date="2026-10-12"):
    report = client.post(
        f"/api/v1/members/{member_id}/reports",
        json={"examDate": exam_date, "metrics": metrics},
        headers=auth,
    )
    assert report.status_code == 201, report.text
    result = client.post(
        f"/api/v1/reports/{report.json()['id']}/confirm", headers=auth
    )
    assert result.status_code == 200, result.text
    return result.json()


def _next_monday():
    today = date.today()
    return today + timedelta(days=(7 - today.weekday()) % 7 or 7)


def test_articles_seeded_and_detail_sanitized(client, auth):
    response = client.get("/api/v1/articles", headers=auth)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] >= 10
    assert all(item["readMinutes"] >= 2 for item in body["items"])

    detail = client.get("/api/v1/articles/triglycerides", headers=auth)
    assert detail.status_code == 200
    article = detail.json()
    assert "甘油三酯" in article["title"]
    assert article["disclaimer"].startswith("本文用于健康科普")
    assert "<script>" not in article["contentMd"]


def test_article_search_and_404(client, auth):
    found = client.get("/api/v1/articles?q=尿酸", headers=auth)
    assert found.status_code == 200
    assert found.json()["total"] >= 1
    missing = client.get("/api/v1/articles/not-found", headers=auth)
    assert missing.status_code == 404


def test_plan_generation_toggle_and_idempotency(client, auth):
    member = _member(client, auth)
    result = _confirmed(
        client,
        auth,
        member["id"],
        [{"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "mmol/L"}],
    )
    week_start = _next_monday().isoformat()
    generated = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={
            "assessmentId": result["assessmentId"],
            "weekStart": week_start,
            "force": False,
        },
        headers=auth,
    )
    assert generated.status_code == 201, generated.text
    plan = generated.json()
    assert len(plan["days"]) == 7
    assert plan["days"][0]["diet"]
    assert plan["days"][0]["exercise"]
    assert "依据" in plan["sourceNote"]
    assert "不含药物" in plan["disclaimer"]
    assert plan["assessmentId"] == result["assessmentId"]

    again = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={
            "assessmentId": result["assessmentId"],
            "weekStart": week_start,
        },
        headers=auth,
    )
    assert again.status_code == 200
    assert again.json()["id"] == plan["id"]

    item_id = plan["days"][0]["dietItemId"]
    toggled = client.patch(
        f"/api/v1/plan-items/{item_id}", json={"done": True}, headers=auth
    )
    assert toggled.status_code == 200, toggled.text
    assert toggled.json()["doneDiet"] is True
    saved = client.get(
        f"/api/v1/members/{member['id']}/plans?weekStart={week_start}", headers=auth
    )
    assert saved.json()["days"][0]["doneDiet"] is True


def test_plan_requires_assessment_and_monday(client, auth):
    member = _member(client, auth)
    result = _confirmed(
        client,
        auth,
        member["id"],
        [{"indicatorCode": "GLU_FASTING", "value": 5.2, "unit": "mmol/L"}],
    )
    tuesday = (date.today() + timedelta(days=(1 - date.today().weekday()) % 7 or 7)).isoformat()
    response = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={"assessmentId": result["assessmentId"], "weekStart": tuesday},
        headers=auth,
    )
    assert response.status_code == 400
    no_assessment = _member(client, auth, name="无报告")
    missing = client.post(
        f"/api/v1/members/{no_assessment['id']}/plans",
        json={"assessmentId": result["assessmentId"], "weekStart": _next_monday().isoformat()},
        headers=auth,
    )
    assert missing.status_code == 404


def test_plan_covers_four_lifestyle_focuses(client, auth):
    member = _member(client, auth)
    result = _confirmed(
        client,
        auth,
        member["id"],
        [
            {"indicatorCode": "SBP", "value": 150, "unit": "mmHg"},
            {"indicatorCode": "GLU_FASTING", "value": 7.4, "unit": "mmol/L"},
            {"indicatorCode": "TG", "value": 2.6, "unit": "mmol/L"},
            {"indicatorCode": "UA", "value": 500, "unit": "µmol/L"},
        ],
    )
    plan = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={"assessmentId": result["assessmentId"], "weekStart": _next_monday().isoformat()},
        headers=auth,
    ).json()
    diet = " ".join(day["diet"] for day in plan["days"])
    assert "低盐" in diet
    assert "控糖" in diet
    assert "控脂" in diet
    assert "低嘌呤" in diet


def test_pregnancy_plan_has_conservative_note(client, auth):
    member = _member(
        client,
        auth,
        name="孕妇",
        sex="FEMALE",
        birthYear=1995,
        pregnancyStatus="PREGNANT",
    )
    result = _confirmed(
        client,
        auth,
        member["id"],
        [{"indicatorCode": "HGB", "value": 108, "unit": "g/L"}],
    )
    plan = client.post(
        f"/api/v1/members/{member['id']}/plans",
        json={"assessmentId": result["assessmentId"], "weekStart": _next_monday().isoformat()},
        headers=auth,
    )
    assert plan.status_code == 201, plan.text
    body = plan.json()
    assert "咨询医生" in body["precautions"]
    assert "妊娠" in body["precautions"]
