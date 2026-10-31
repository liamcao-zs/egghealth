# 康迹 HealthTrace · Lite

> 《软件工程》课程设计 · 题目 08：个人体检报告追踪与健康风险预警系统
> 团队：曹立硕、胡祺
> 平台：Windows 电脑端（安卓待老师确认；必要时 Capacitor 兜底）
> 当前阶段：**Lite P0 已实现；Docker/真实 OCR 部署验收 BLOCKED，见 `NIGHT_RUN_REPORT.md`**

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

**不做**：诊断、开药、剂量/频次、医院对接、真实患者数据、Android/iOS（除非老师硬性要求）。

---

## Lite 技术栈

- 后端：Python 3.11 + FastAPI + SQLAlchemy + **SQLite**
- 前端：React 18 + TypeScript + Vite + Tailwind + Recharts
- OCR：PaddleOCR（CPU，进程内懒加载）
- 智能体：规则引擎 15-18 条，≥3 类分支，判定依据可查，80 例小评测
- 部署：**单 Docker 容器 + ./data 卷**
- 测试：pytest + httpx；前端 lint/build

> 完全体（Java/Spring + PostgreSQL + 4 服务 + 240 例评测）已移出本仓库，归档在 `F:/HealthTrace_FullDocs`；本仓库只保留 Lite 文档，不要按完全体做。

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

- 课程 PDF 写“3-5 人”，本组 2 人：**第一周找老师书面确认**。
- 今晚先发邮件问：**安卓是否硬性要求？只做 Windows 电脑端是否可以？**
- 所有医学阈值均为示例，需按实验室参考区间配置并由医学背景的人复核；系统只做风险提示，不构成诊断。
- 演示数据必须合成/脱敏；不要把真实报告、密钥、数据库备份提交到 Git。
