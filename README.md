# 康迹 HealthTrace · Lite

> 《软件工程》课程设计 · 题目 08：个人体检报告追踪与健康风险预警系统
> 团队：曹立硕、胡祺
> 平台：**Android 用户端（Capacitor）+ Windows 后台管理（桌面 EXE 规划）**
> 平台变更：老师已于 2026-11-17 确认安卓用户端是硬性要求；后端/规则/加密复用，不重写。
> 当前阶段：**后端与 Web 后台已实现；Android debug APK 与 Windows 管理 EXE 已构建；真机/完整点击验收未完成；Docker/真实 OCR 仍 BLOCKED**，见 `NIGHT_RUN_REPORT.md`。

---

## 这是什么

把纸质/PDF 体检报告变成可追溯的指标档案：

- 报告录入：按分类表单 + 拍照/PDF OCR（3 种版式）+ 人工校对
- 指标趋势：任选指标/时间段，参考区间带，异常点
- 风险分级：规则引擎输出“关注/复查/就医”，附通俗解释、建议、判定依据
- 家庭档案：父母/配偶/子女不限成员，独立查看/横向对比
- 科普知识 + 健康计划（饮食/运动）
- 后台：指标库、参考区间、建议文案、规则只读列表
- 安全：字段/文件加密、JWT、RBAC、简单审计；单容器一键
- 用户端：Android APK（Capacitor WebView，复用同一套 React 页面）
- 后台：Windows 浏览器/桌面 EXE（FastAPI 托管后台页面）

**不做**：诊断、开药、剂量/频次、医院对接、真实患者数据、iOS（除非老师另行要求）。

---

## Lite 技术栈

- 后端：Python 3.11 + FastAPI + SQLAlchemy + **SQLite**
- 用户端：React 18 + TypeScript + Vite + Tailwind + Recharts + **Capacitor 7 Android**
- 后台：同一 React 后台；Windows EXE 壳（PyWebView/PyInstaller，已构建）
- OCR：PaddleOCR（CPU，进程内懒加载）
- 智能体：规则引擎 15-18 条，≥3 类分支，判定依据可查，80 例小评测
- 部署：**单 Docker 容器 + ./data 卷**；Android 通过局域网连接 Windows 后端
- 测试：pytest + httpx；前端 lint/build；Edge headless 页面加载 smoke

> 完全体（Java/Spring + PostgreSQL + 4 服务 + 240 例评测）已移出本仓库，归档在 `F:/HealthTrace_FullDocs`；本仓库只保留 Lite 文档，不要按完全体做。

---

## 项目结构 / 当前状态

详细目录见 [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)。

```text
app/                 FastAPI 后端 + 规则/OCR/加密
frontend/            React 用户端 + 后台（Web/Android 共用）
frontend/android/    Capacitor 7 生成的 Android 工程
desktop_admin/       Windows 管理 EXE（规划）
tests/               pytest（90 项）
demo-data/ocr/       A/B/C 合成图与标注
prompts/             给 Android/Windows/动效 Agent 的提示词
```

| 交付 | 状态 |
|---|---|
| 后端 / Web 后台 | 可运行，pytest 90 passed |
| Android 工程 / APK | Capacitor 7 已生成；JDK 21 + Android SDK 35 已装；**debug APK 已构建** |
| Windows 管理 EXE | **已构建**：`release/HealthTraceAdmin.exe` |
| 前端动效 | **交给其他 Agent**，提示词见 `prompts/frontend-motion.md` |
| Docker / 真实 OCR | **BLOCKED**，见夜间报告 |

- Android 构建与联调：[ANDROID_BUILD.md](ANDROID_BUILD.md)
- Windows EXE 规划：[WINDOWS_ADMIN.md](WINDOWS_ADMIN.md)
- Agent 交接：[AGENT_PROMPTS.md](AGENT_PROMPTS.md)

### 本地交付产物（gitignored）

```text
release/
├─ HealthTrace-1.0-debug.apk    Android debug APK（4.2MB）
├─ HealthTraceAdmin.exe         Windows 管理 EXE（16MB，需先启动后端）
└─ server_url.example.txt       管理端后端地址示例
```

> APK 未真机/模拟器运行；EXE 已验证启动并加载 `/login`，未完成 admin 点击验收。

---

## 文档

Lite 主文档在 [`docs/`](docs/README.md)。先读：

1. [docs/01_课程要求解读与总体方案.md](docs/01_课程要求解读与总体方案.md) — 范围/砍单/6 周/Excel
2. [docs/02_需求规格与验收标准.md](docs/02_需求规格与验收标准.md) — 做什么/验收
3. [docs/03_系统架构与技术选型.md](docs/03_系统架构与技术选型.md) — Python/SQLite/单容器
4. [docs/04_数据库设计.md](docs/04_数据库设计.md) — 15 张表
5. [docs/05_智能体设计专章.md](docs/05_智能体设计专章.md) — 规则/分支/trace
6. [docs/09_代码规范与Git协作.md](docs/09_代码规范与Git协作.md) — Python/React/GitHub
7. [docs/15_CLAUDE.md模板与开发启动提示词.md](docs/15_CLAUDE.md模板与开发启动提示词.md) — 开工提示词

其他：UML 图源在 [`docs/diagrams/`](docs/diagrams/README.md)；贡献量模板在 [`docs/团队贡献量模板.csv`](docs/团队贡献量模板.csv)。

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

首次运行前复制 `.env.example` 为 `.env`，并生成 `APP_CRYPTO_KEY`（base64 32 字节）与 `JWT_SECRET`。
`.env` 已在 `.gitignore` 中，不要提交。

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

- 模拟器服务器地址：`http://10.0.2.2:8080/api/v1`
- 真机：`http://<Windows电脑局域网IP>:8080/api/v1`（同一 Wi-Fi，防火墙放行 8080）
- 已构建 APK：`release/HealthTrace-1.0-debug.apk`（4.2MB）；未真机/模拟器运行验证，详见 [ANDROID_BUILD.md](ANDROID_BUILD.md)。

### Windows 管理端

- 现在可用浏览器打开 `http://localhost:8080`，使用 `admin` 登录。
- 桌面 EXE：`release/HealthTraceAdmin.exe`（需先启动后端；默认 `http://127.0.0.1:8080`）。
- 已做启动加载检查；完整 admin 点击验收未执行，详见 [WINDOWS_ADMIN.md](WINDOWS_ADMIN.md)。

## 一键运行

```bash
docker compose up -d --build
# 浏览器打开 http://localhost:8080
# 演示账号：demo / Demo@2026（USER）；admin / Admin@2026（ADMIN）
```

> 单容器 + `./data` 卷；OCR 默认不安装（`INSTALL_OCR=false`），识别不可用时前端会提示手工录入。
> 如需 OCR 运行时，设置 `INSTALL_OCR=true` 并重新构建；PaddleOCR 依赖体积较大，模型可用性需在目标机器确认。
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

> Agent/OCR 评测均为合成数据；OCR 当前评测的是解析器 fixture，不是 PaddleOCR 真机推理。
> 所有医学阈值均为示例，需医学复核。

## 交付验证

- [NIGHT_RUN_REPORT.md](NIGHT_RUN_REPORT.md) — 实际执行结果、BLOCKED 项、剩余风险
- [MANUAL_QA_CHECKLIST.md](MANUAL_QA_CHECKLIST.md) — 尚未执行的浏览器逐项验收清单
- [MEDICAL_REVIEW.md](MEDICAL_REVIEW.md) — 18 条规则/参考区间/文案复核表，状态：**待医学复核**

> Docker daemon 在本机不可用，镜像未实际构建；PaddleOCR 未真机验证。详见报告。

---

## 重要提醒

- 课程 PDF 写“3-5 人”，本组 2 人：2 人组是否允许需按老师书面确认存档。
- 老师已确认安卓为硬性要求：用户端按 Capacitor Android 交付，Windows 负责后台管理。
- 所有医学阈值均为示例，需按实验室参考区间配置并由医学背景的人复核；系统只做风险提示，不构成诊断。
- 演示数据必须合成/脱敏；不要把真实报告、密钥、数据库备份提交到 Git。
