# EggHealth · Lite

> 《软件工程》课程设计 · 题目 08：个人体检报告追踪与健康风险预警系统
> 团队：曹立硕（组长 / 架构师）、胡祺（配置管理员）、傅万涛（测试经理）
> 平台：**Android 用户端（Capacitor）+ Windows 后台管理（PyWebView EXE）**
> 当前阶段：**主流程已跑通**——手工/OCR 录入 → 校对归档 → 规则评估 → 三级风险 → 判定依据 → 趋势 → 计划；90 个 pytest 全绿；Android debug APK 已构建并在模拟器登录、浏览通过；Windows EXE 可加载后台。

---

## 这是什么

把纸质/PDF 体检报告变成可追溯的家庭指标档案：

- 报告录入：分类表单 + 拍照/PDF OCR（A/B/C 三种版式）+ 人工校对
- 指标趋势：任选指标/时间段，参考区间带，异常点
- 风险分级：18 条规则输出“关注/复查/就医”，附通俗解释、建议、判定依据
- 家庭档案：父母/配偶/子女不限成员，独立查看/横向对比
- 科普知识 + 健康计划（7 天饮食/运动，逐项打卡）
- 后台：指标库、参考区间、建议文案、规则只读列表、审计
- 安全：字段/文件 AES-GCM 加密、JWT、RBAC、审计；单容器一键
- 用户端：Android APK（Capacitor WebView，复用同一套 React 页面）
- 后台：Windows 浏览器 / 桌面 EXE（PyWebView 壳，连 FastAPI）

**不做**：诊断、开药、剂量/频次、医院对接、真实患者数据、iOS（除非老师另行要求）。

---

## 技术栈

- 后端：Python 3.11/3.12 + FastAPI + SQLAlchemy 2 + **SQLite** + Pydantic v2
- 用户端：React 18 + TypeScript + Vite + Tailwind + Recharts + TanStack Query + **Capacitor 7 Android**
- 后台：同一 React 后台；Windows EXE 壳（PyWebView + PyInstaller）
- OCR：PaddleOCR 3.1（PP-OCRv5，CPU，进程内懒加载；首次加载约 15–20 秒）
- 智能体：规则引擎 18 条、5 类决策分支、判定依据可查、80 例小评测
- 部署：**单 Docker 容器 + `./data` 卷**；Android 通过局域网连接 Windows 后端
- 测试：pytest + httpx + Edge/Playwright 浏览器 E2E

> 完全体（Java/Spring + PostgreSQL + 4 服务 + 240 例评测）已移出本仓库；本仓库只保留 Lite 文档，不要按完全体做。

---

## 项目结构 / 当前状态

详细目录见 [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)。

```text
app/                 FastAPI 后端 + 规则/OCR/加密
frontend/            React 用户端 + 后台（Web/Android 共用）
frontend/android/    Capacitor 7 生成的 Android 工程
desktop_admin/       Windows 管理 EXE 壳（PyWebView）
tests/               pytest（90 项）、Agent 80 例、OCR 9 张
demo-data/ocr/       A/B/C 合成图与标注
docs/                课程报告/答辩文档
release/             APK / EXE / 服务器地址示例
```

| 交付 | 状态 |
|---|---|
| 后端 / Web 后台 | 可运行，pytest **90 passed** |
| Android 工程 / APK | **debug APK 已构建**；模拟器已安装、登录、概览/报告/风险/计划浏览通过 |
| Windows 管理 EXE | `EggHealthAdmin.exe` 已构建；需先启动后端 |
| 纸艺前端 | React 已移植原型布局；本轮完成概览/风险/报告/趋势/计划/成员/OCR/后台 |
| OCR | 本机 PaddleOCR 3.1 + PP-OCRv5；A/B/C 实机识别通过，置信度约 92%–99% |
| Docker | 单容器；`INSTALL_OCR=true` 可把 OCR 模型烘进镜像 |

- Android 构建与联调：[ANDROID_BUILD.md](ANDROID_BUILD.md)
- Windows 管理端：[WINDOWS_ADMIN.md](WINDOWS_ADMIN.md)

### 本地交付产物（gitignored）

```text
release/
├─ EggHealth-1.0-debug.apk      Android debug APK（约 5.4MB，com.egghealth.app）
├─ EggHealthAdmin.exe           Windows 管理 EXE（约 16MB，需先启动后端）
└─ server_url.example.txt       管理端后端地址示例
```

---

## 文档

课程报告/答辩文档在 [`docs/`](docs/README.md)。先读：

1. [docs/01_课程要求解读与总体方案.md](docs/01_课程要求解读与总体方案.md) — 范围/6 周/分工
2. [docs/02_需求规格与验收标准.md](docs/02_需求规格与验收标准.md) — 做什么/验收
3. [docs/03_系统架构与技术选型.md](docs/03_系统架构与技术选型.md) — Python/SQLite/单容器
4. [docs/04_数据库设计.md](docs/04_数据库设计.md) — 15 张表
5. [docs/05_智能体设计专章.md](docs/05_智能体设计专章.md) — 规则/分支/trace
6. [docs/06_OCR三版式适配方案.md](docs/06_OCR三版式适配方案.md) — A/B/C/置信度/校对
7. [docs/09_代码规范与Git协作.md](docs/09_代码规范与Git协作.md) — Python/React/GitHub

其他：UML 图源在 [`docs/diagrams/`](docs/diagrams/README.md)；贡献量模板在 [`docs/团队贡献量模板.csv`](docs/团队贡献量模板.csv)。PPT 素材在桌面 `EggHealth-PPT素材.md`。

---

## 本地开发

```bash
python -m venv .venv
# Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8080

cd frontend
npm install
npm run dev      # http://localhost:5173，API 代理到 8080
# 或 npm run build，构建后 FastAPI 直接托管 frontend/dist
```

首次运行前复制 `.env.example` 为 `.env`，并生成 `APP_CRYPTO_KEY`（base64 32 字节）与 `JWT_SECRET`。`.env` 已在 `.gitignore` 中，不要提交。

需要真实 OCR 时：

```bash
pip install -r requirements-ocr.txt
# PaddleOCR 3.1.0 + PaddlePaddle 3.1.0 + PyMuPDF
```

### Android 用户端

```powershell
cd F:\RJGCkeshe
uvicorn app.main:app --host 0.0.0.0 --port 8080

cd frontend
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
# APK: app/build/outputs/apk/debug/app-debug.apk
```

- 模拟器服务器地址：`http://10.0.2.2:8080/api/v1`（默认值）
- 真机：`http://<Windows电脑局域网IP>:8080/api/v1`（同一 Wi-Fi，防火墙放行 8080）
- 已构建 APK：`release/EggHealth-1.0-debug.apk`（`com.egghealth.app`）；模拟器已验证登录与主页面，详见 [ANDROID_BUILD.md](ANDROID_BUILD.md)。

### Windows 管理端

- 浏览器打开 `http://localhost:8080`，使用 `admin / Admin@2026`。
- 桌面 EXE：`release/EggHealthAdmin.exe`（需先启动后端；默认 `http://127.0.0.1:8080`）。
- 如后端在另一台机器，把 `server_url.txt` 放在 EXE 同目录，内容写后端地址，重启 EXE。
- 管理员默认不能查看成员健康数据。

## 一键运行

```bash
docker compose up -d --build
# 浏览器打开 http://localhost:8080
# 演示账号：demo / Demo@2026（USER）；admin / Admin@2026（ADMIN）
```

> 单容器 + `./data` 卷；OCR 默认不安装（`INSTALL_OCR=false`），识别不可用时前端提示手工录入。
> 需要 OCR 时设置 `INSTALL_OCR=true` 并重新构建；PaddleOCR 依赖体积较大，模型可用性需在目标机器确认。
> 国内网络构建缓慢时设置 `APT_MIRROR=mirrors.tuna.tsinghua.edu.cn` 与 `PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple`。Docker Engine 29 的 `docker compose build`（bake）可能失败且无有效日志；此时改用 `docker buildx build ... --load .`，再 `docker compose up -d --no-build`。`scripts/start.ps1` 已内置回退。
> 首次运行可执行 `.\scripts\start.ps1` 自动生成 `.env` 并等待健康检查。
> Docker 内固定 `APP_ENV=docker`（关闭 `/docs`）；`./data` 绑定挂载保留 SQLite 和上传文件。
> Linux 主机若容器用户 UID 10001 无写权限，先执行 `sudo chown -R 10001:10001 ./data`；Windows Docker Desktop 通常无需处理。

## 测试

```bash
pytest -q
python scripts/evaluate_agent.py    # 80 例 Agent 评测
python scripts/evaluate_ocr.py      # 3 版式 × 3 例解析器评测
cd frontend && npm run build
```

> Agent/OCR 评测均为合成数据；OCR 解析器评测与 PaddleOCR 真机推理分开记录。
> 所有医学阈值均为示例，需医学复核。

## 交付验证

- [MANUAL_QA_CHECKLIST.md](MANUAL_QA_CHECKLIST.md) — 浏览器逐项验收清单
- [MEDICAL_REVIEW.md](MEDICAL_REVIEW.md) — 18 条规则/参考区间/文案复核表，状态：**待医学复核**
- 本机实测：90 pytest；浏览器 E2E 全流程；PaddleOCR A/B/C；Android 模拟器登录与 4 个主页面；Windows EXE 启动加载。

---

## 重要提醒

- 课程 PDF 要求 3-5 人，本组 3 人，已按课程建议设置组长/架构师、配置管理员、测试经理三个角色。
- 老师已确认安卓为硬性要求：用户端按 Capacitor Android 交付，Windows 负责后台管理。
- 所有医学阈值均为示例，需按实验室参考区间配置并由医学背景的人复核；系统只做风险提示，不构成诊断。
- 演示数据必须合成/脱敏；不要把真实报告、密钥、数据库备份提交到 Git。
