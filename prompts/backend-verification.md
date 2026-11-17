# Docker / OCR 验证 Agent 提示词

> 复制本文件给后端验证 Agent。项目根：`F:\RJGCkeshe`。

## 先读

- `NIGHT_RUN_REPORT.md`
- `Dockerfile`
- `docker-compose.yml`
- `requirements-ocr.txt`
- `ANDROID_BUILD.md`（了解 LAN 后端要求）
- `CLAUDE.md`

## 硬规则

- 不伪造 Docker/OCR 结果。
- Docker daemon 未启动时只写 BLOCKED，不要反复重试/假 build。
- 不把 3×3 解析器 fixture 当 PaddleOCR 真机精度。
- 不自行更换 OCR 引擎（除非用户明确同意）。
- 不提交 `.env`/data/密钥。

## 任务 A：Docker 无 OCR

1. `docker info`。失败：写 BLOCKED，停止。
2. 成功：
   ```powershell
   cd F:\RJGCkeshe
   docker compose build --build-arg INSTALL_OCR=false
   docker compose up -d
   docker compose ps
   curl.exe -s http://localhost:8080/api/v1/health
   docker compose logs --tail=100 app
   ```
3. 验收：healthy、status/db ok、demo 登录、`/members`、`restart app` 后数据仍在。
4. 最多修 2 轮 Dockerfile/compose（端口、密钥、data 权限、libgomp1、curl healthcheck）；仍失败写 BLOCKED。

## 任务 B：OCR 真机（A 通过后）

1. `$env:INSTALL_OCR="true"; docker compose build`
2. 失败先查 libgomp1/libgl1/libglib2.0-0、paddlepaddle/paddleocr 的 Python 3.11 wheel。
3. 成功则确认模型已烘入镜像，上传 `demo-data/ocr/A|B|C`，记录 A/B/C 各至少 1 张的真实识别行、置信度、耗时。
4. 两次仍失败：写“PaddleOCR 在 Python 3.11 镜像失败，建议 RapidOCR 备选”，等用户决定。

## 输出

真实命令/输出、BLOCKED、通过/失败项、剩余风险。
