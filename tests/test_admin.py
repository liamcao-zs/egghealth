def test_user_cannot_access_admin(client, auth):
    response = client.get("/api/v1/admin/indicators", headers=auth)
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"


def test_admin_indicator_crud_and_disable(client, admin_headers):
    created = client.post(
        "/api/v1/admin/indicators",
        json={
            "code": "TEST_MARKER",
            "name": "测试指标",
            "aliases": ["测试别名"],
            "category": "OTHER",
            "defaultUnit": "U/L",
            "valueType": "NUMERIC",
            "precision": 2,
            "enabled": True,
        },
        headers=admin_headers,
    )
    assert created.status_code == 201, created.text
    indicator = created.json()
    assert indicator["code"] == "TEST_MARKER"

    duplicate = client.post(
        "/api/v1/admin/indicators",
        json={
            "code": "TEST_MARKER",
            "name": "重复",
            "category": "OTHER",
        },
        headers=admin_headers,
    )
    assert duplicate.status_code == 400

    updated = client.patch(
        f"/api/v1/admin/indicators/{indicator['id']}",
        json={"name": "测试指标二", "enabled": False},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "测试指标二"
    assert updated.json()["enabled"] is False

    disabled = client.delete(
        f"/api/v1/admin/indicators/{indicator['id']}", headers=admin_headers
    )
    assert disabled.status_code == 200
    assert disabled.json()["enabled"] is False

    admin_list = client.get(
        "/api/v1/admin/indicators?q=TEST_MARKER", headers=admin_headers
    )
    assert admin_list.json()["items"]


def test_admin_range_crud_and_overlap(client, admin_headers):
    indicator = client.post(
        "/api/v1/admin/indicators",
        json={
            "code": "TEST_RANGE",
            "name": "范围测试",
            "category": "OTHER",
            "defaultUnit": "U/L",
        },
        headers=admin_headers,
    ).json()
    payload = {
        "sex": "ANY",
        "ageMin": 0,
        "ageMax": 120,
        "pregnancy": "ANY",
        "lower": 1,
        "upper": 5,
        "unit": "U/L",
        "source": "测试来源",
        "effectiveFrom": "2020-01-01",
    }
    created = client.post(
        f"/api/v1/admin/indicators/{indicator['id']}/ranges",
        json=payload,
        headers=admin_headers,
    )
    assert created.status_code == 201, created.text
    range_item = created.json()
    assert range_item["lower"] == 1

    overlap = client.post(
        f"/api/v1/admin/indicators/{indicator['id']}/ranges",
        json={**payload, "upper": 6},
        headers=admin_headers,
    )
    assert overlap.status_code == 400

    patched = client.patch(
        f"/api/v1/admin/ranges/{range_item['id']}",
        json={"upper": 7},
        headers=admin_headers,
    )
    assert patched.status_code == 200
    assert patched.json()["upper"] == 7

    assert (
        client.delete(
            f"/api/v1/admin/ranges/{range_item['id']}", headers=admin_headers
        ).status_code
        == 204
    )


def test_admin_advice_crud_and_sanitize(client, admin_headers):
    created = client.post(
        "/api/v1/admin/advice",
        json={
            "level": "REVISIT",
            "title": "复查提示",
            "bodyMd": "<script>alert(1)</script>建议按时复查。",
            "sourceRef": "示例来源",
        },
        headers=admin_headers,
    )
    assert created.status_code == 201, created.text
    advice = created.json()
    assert "<script>" not in advice["bodyMd"]
    assert "建议按时复查" in advice["bodyMd"]

    patched = client.patch(
        f"/api/v1/admin/advice/{advice['id']}",
        json={"title": "复查提示（更新）", "enabled": False},
        headers=admin_headers,
    )
    assert patched.status_code == 200
    assert patched.json()["enabled"] is False

    assert (
        client.delete(
            f"/api/v1/admin/advice/{advice['id']}", headers=admin_headers
        ).status_code
        == 204
    )


def test_admin_rules_are_read_only_and_counted(client, admin_headers):
    response = client.get("/api/v1/admin/rules", headers=admin_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["version"] == "lite-2026.11"
    assert len(body["items"]) == 18
    assert all("condition" in item for item in body["items"])

    code = body["items"][0]["code"]
    detail = client.get(f"/api/v1/admin/rules/{code}", headers=admin_headers)
    assert detail.status_code == 200
    assert detail.json()["condition"]

    stats = client.get(
        f"/api/v1/admin/rules/{code}/stats", headers=admin_headers
    )
    assert stats.status_code == 200
    assert "hitCount" in stats.json()


def test_admin_audit_and_stats(client, admin_headers):
    client.post(
        "/api/v1/admin/indicators",
        json={
            "code": "TEST_AUDIT",
            "name": "审计测试",
            "category": "OTHER",
        },
        headers=admin_headers,
    )
    audit = client.get(
        "/api/v1/admin/audit-logs?action=ADMIN_UPDATE", headers=admin_headers
    )
    assert audit.status_code == 200
    assert audit.json()["total"] >= 1
    stats = client.get("/api/v1/admin/stats", headers=admin_headers)
    assert stats.status_code == 200
    body = stats.json()
    assert "members" in body and "reports" in body
    assert "ocrSuccessRate" in body
