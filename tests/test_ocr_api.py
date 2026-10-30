from io import BytesIO

from PIL import Image

from app.ocr.blocks import OcrExtraction, TextBlock
from app.ocr.engine import OcrUnavailable


def _png() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (800, 800), "white").save(buffer, format="PNG")
    return buffer.getvalue()


def _blocks() -> list[TextBlock]:
    def block(text, x, y, conf=0.95):
        return TextBlock(text=text, bbox=(x, y, x + 60, y + 20), confidence=conf)

    return [
        block("项目", 10, 100),
        block("结果", 200, 100),
        block("单位", 300, 100),
        block("参考范围", 380, 100),
        block("空腹血糖", 10, 140, 0.62),
        block("7.4", 200, 140, 0.62),
        block("mmol/L", 300, 140, 0.62),
        block("3.9-6.1", 380, 140, 0.62),
        block("丙氨酸氨基转移酶", 10, 180),
        block("52", 200, 180),
        block("U/L", 300, 180),
        block("9-50", 380, 180),
    ]


class FakeEngine:
    def extract(self, data, mime, page_count=1):
        return OcrExtraction(
            layout_type="A",
            layout_confidence=0.93,
            page_count=1,
            blocks=_blocks(),
            engine_version="fake-paddle-1.0",
        )


class UnavailableEngine:
    def extract(self, data, mime, page_count=1):
        raise OcrUnavailable("识别服务暂不可用，可先手工录入。")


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


def test_ocr_end_to_end_and_encrypted_file(client, auth, monkeypatch):
    monkeypatch.setattr(
        "app.services.ocr_service.get_ocr_engine", lambda: FakeEngine()
    )
    member = _member(client, auth)
    image = _png()
    response = client.post(
        f"/api/v1/members/{member['id']}/ocr-jobs",
        files={"file": ("report.png", image, "image/png")},
        headers=auth,
    )
    assert response.status_code == 202, response.text
    job_id = response.json()["jobId"]

    job = client.get(f"/api/v1/ocr-jobs/{job_id}", headers=auth)
    assert job.status_code == 200
    assert job.json()["status"] == "PARSED"
    assert job.json()["layoutType"] == "A"

    result = client.get(f"/api/v1/ocr-jobs/{job_id}/result", headers=auth)
    assert result.status_code == 200, result.text
    body = result.json()
    assert body["summary"]["total"] == 2
    assert body["summary"]["needsReview"] == 1
    assert body["rows"][0]["indicatorCode"] == "GLU_FASTING"
    assert body["rows"][0]["needsReview"] is True
    assert body["rows"][1]["indicatorCode"] == "ALT"

    apply_payload = {
        "examDate": "2026-10-12",
        "institution": "市第一医院",
        "reportType": "GENERAL",
        "rows": [
            {
                "rowId": row["rowId"],
                "indicatorCode": row["indicatorCode"],
                "value": row["value"],
                "valueText": row["valueText"],
                "unit": row["unit"],
                "refLower": row["refLower"],
                "refUpper": row["refUpper"],
                "refText": row["refText"],
                "corrected": True,
            }
            for row in body["rows"]
        ],
    }
    applied = client.post(
        f"/api/v1/ocr-jobs/{job_id}/apply", json=apply_payload, headers=auth
    )
    assert applied.status_code == 201, applied.text
    report_id = applied.json()["reportId"]

    report = client.get(f"/api/v1/reports/{report_id}", headers=auth)
    assert report.status_code == 200
    assert report.json()["source"] == "OCR"
    assert report.json()["metricCount"] == 2
    assert report.json()["metrics"][0]["ocrConfidence"] == 0.62
    assert report.json()["metrics"][0]["sourcePage"] == 1

    file_response = client.get(f"/api/v1/reports/{report_id}/file", headers=auth)
    assert file_response.status_code == 200
    assert file_response.content == image

    again = client.post(
        f"/api/v1/ocr-jobs/{job_id}/apply", json=apply_payload, headers=auth
    )
    assert again.status_code == 409
    assert again.json()["code"] == "OCR_ALREADY_APPLIED"


def test_ocr_unavailable_degrades_to_manual(client, auth, monkeypatch):
    monkeypatch.setattr(
        "app.services.ocr_service.get_ocr_engine", lambda: UnavailableEngine()
    )
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/ocr-jobs",
        files={"file": ("report.png", _png(), "image/png")},
        headers=auth,
    )
    assert response.status_code == 202
    job = client.get(
        f"/api/v1/ocr-jobs/{response.json()['jobId']}", headers=auth
    ).json()
    assert job["status"] == "FAILED"
    assert "手工录入" in job["errorMessage"]


def test_ocr_upload_rejects_unsupported_type(client, auth):
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/ocr-jobs",
        files={"file": ("report.heic", b"\x00\x00\x00\x18ftypheic", "image/heic")},
        headers=auth,
    )
    assert response.status_code == 415
    assert response.json()["code"] == "FILE_TYPE_UNSUPPORTED"


def test_ocr_upload_rejects_too_large(client, auth):
    member = _member(client, auth)
    too_large = b"\xff\xd8\xff" + b"0" * (15 * 1024 * 1024)
    response = client.post(
        f"/api/v1/members/{member['id']}/ocr-jobs",
        files={"file": ("big.jpg", too_large, "image/jpeg")},
        headers=auth,
    )
    assert response.status_code == 413
    assert response.json()["code"] == "FILE_TOO_LARGE"


def test_ocr_job_is_isolated(client, auth, second_user_headers, monkeypatch):
    monkeypatch.setattr(
        "app.services.ocr_service.get_ocr_engine", lambda: FakeEngine()
    )
    member = _member(client, auth)
    response = client.post(
        f"/api/v1/members/{member['id']}/ocr-jobs",
        files={"file": ("report.png", _png(), "image/png")},
        headers=auth,
    )
    job_id = response.json()["jobId"]
    other = client.get(f"/api/v1/ocr-jobs/{job_id}", headers=second_user_headers)
    assert other.status_code == 404
