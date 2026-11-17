# 下一个聊天框继续用提示词（后端交付验证）

> 直接复制下面整段到新聊天框。项目根：`F:\RJGCkeshe`。

---

你是 HealthTrace Lite 的后端交付验证 Agent。项目是软件工程课程设计，当前平台已变为 **Android 用户端（Capacitor）+ Windows 后台管理（PyWebView EXE）+ FastAPI/SQLite 后端**。不要重写已完成的业务功能，只做后端验证、部署、OCR 真机和缺口修复。

## 先读

- `NIGHT_RUN_REPORT.md`
- `PROJECT_STRUCTURE.md`
- `README.md`
- `CLAUDE.md` / `AGENTS.md`
- `ANDROID_BUILD.md`、`WINDOWS_ADMIN.md`
- `docs/01`、`docs/03`、`docs/04`、`docs/07`、`docs/09`、`docs/11` 中与部署/验收有关的部分

## 当前真实状态

- 后端功能层已实现：15 表 SQLite、登录/成员、手工报告/修订、OCR job 与 A/B/C 解析器、趋势、18 条规则、风险 trace、计划、科普、后台指标/区间/文案/规则只读/审计。
- `pytest -q` 最近结果：**90 passed**。
- `frontend npm run build` 通过。
- Docker：**BLOCKED**，本机 Docker daemon 未启动；尚未实际 build/run。
- PaddleOCR：**BLOCKED**，未安装/真机验证；`/api/v1/health` 中 `ocr:"unavailable"`。
- Android `release/HealthTrace-1.0-debug.apk` 和 Windows `release/HealthTraceAdmin.exe` 已构建，但真机/完整点击验收未完成。
- 80 例 Agent 评测、3×3 OCR 结果是**合成规则一致性/解析器 fixture**，不是临床准确率或真实 OCR 精度。
- 医学复核未签字；前端动效由其他 Agent 负责，不要改。

## 铁律

1. 不改技术栈：Python 3.11 + FastAPI + SQLite；Android Capacitor；Windows PyWebView。
2. 不重写业务/规则/加密/API；只修部署/验证问题。
3. 不伪造 Docker/OCR/浏览器/APK 结果；失败写 **BLOCKED + 原因 + 下一步**。
4. 不提交 `.env`、`data/`、真实报告、APK/EXE、`node_modules`。
5. 不 push GitHub；不修改 `docs/`、课程 PDF、`题目8.txt`、`前端提示词.txt`。
6. 医学阈值只能引用 `MEDICAL_REVIEW.md` 的“待医学复核”；不要宣称已复核。

## 任务顺序

### A. Docker 无 OCR（最高优先）

1. 执行 `docker info`。
2. 若失败：不要反复重试，不假 build；在 `NIGHT_RUN_REPORT.md` 写 BLOCKED，继续任务 C。
3. 若成功：
   ```powershell
   cd F:\RJGCkeshe
   docker compose build --build-arg INSTALL_OCR=false
   docker compose up -d
   docker compose ps
   curl.exe -s http://localhost:8080/api/v1/health
   docker compose logs --tail=100 app
   ```
4. 验收：app healthy；health 中 status/db ok；demo 登录并调用 `/members`；`docker compose restart app` 后数据仍在。
5. 最多修 2 轮 Dockerfile/compose（端口、密钥、data 权限、libgomp1、curl healthcheck）。

### B. OCR 真机（A 通过后）

1. `$env:INSTALL_OCR="true"; docker compose build`。
2. 若失败：检查 libgomp1/libgl1/libglib2.0-0、PaddleOCR/PaddlePaddle 的 Python 3.11 wheel；最多修 2 轮。
3. 成功：确认模型已烘入镜像，上传 `demo-data/ocr/A|B|C` 各至少 1 张，记录真实行、置信度、耗时。
4. 两次失败：写“PaddleOCR 在 Python 3.11 镜像失败，建议 RapidOCR 备选”，等用户决定，**不要自行换引擎**。

### C. 不依赖 Docker 的验证

1. 跑：
   ```powershell
   .\.venv\Scripts\python.exe -m pytest -q
   .\.venv\Scripts\python.exe scripts\evaluate_agent.py
   .\.venv\Scripts\python.exe scripts\evaluate_ocr.py
   cd frontend; npm run build
   ```
2. 用 TestClient/httpx 覆盖登录、成员、手工报告、确认、评估、趋势、计划、越权 403、admin 隔离、加密列。
3. 检查 `.env.example` 空密钥、Dockerfile `curl/libgomp1`、healthcheck、data 持久化、README 命令是否一致。
4. 若 Android/Windows 运行需要后端配合，只改 LAN 绑定/CORS/服务器地址，不改业务。

### D. 结束前

1. 更新 `NIGHT_RUN_REPORT.md`：Docker/OCR 真实结果、pytest/评测输出、BLOCKED、剩余缺口、明早 3 件事。
2. 不创建/移动 sign-off tag；只有全部验收通过才考虑。
3. 停止 uvicorn/容器（除非用户要求保留）。
4. 不 push GitHub。
5. 结尾写：跳过了什么/没检查什么/风险。

## 账号与命令

```powershell
cd F:\RJGCkeshe
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8080

# demo / Demo@2026
# admin / Admin@2026
```

---

> 目标不是再写功能，而是把“后端是否真的可部署、OCR 是否真的可用、测试是否真的通过”验证清楚。
