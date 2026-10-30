# HealthTrace Lite · 项目宪法

个人体检报告追踪与健康风险预警系统；Windows 电脑端；单 Docker 容器；2 人选修课。
家庭成员 → 报告/OCR → 趋势 → 规则引擎三级风险（关注/复查/就医）→ 科普/计划；
管理员维护指标库、参考区间、建议文案；规则只读 + 判定依据。
**不做**：诊断、开药、剂量、医院对接、真实患者数据、Android/iOS。

## 技术栈（不要换）
Python 3.11 + FastAPI + SQLAlchemy 2 + SQLite + Pydantic v2；
PyJWT + argon2-cffi + cryptography AES-GCM；
PaddleOCR CPU 进程内懒加载；
React 18 + TypeScript + Vite + Tailwind 3.4 + Recharts 2 +
TanStack Query + React Router + RHF + Zod；
pytest + httpx；单 Docker 容器 + ./data 卷。

## 命令
```bash
.venv/Scripts/python -m pytest -q
cd frontend && npm run build
uvicorn app.main:app --reload --port 8080
docker compose up -d --build
```

## 规则
- api → services → repositories；路由不写 SQL/规则/加密；ORM 不直接返回。
- 领域类/值对象/仓储/服务/规则引擎；不要一个大 main.py。
- 事务在 service；OCR 不在事务里；日志不记姓名/值/原文。
- 前端 strict TS/禁止 any/Tailwind token/六态/空错加载/无障碍。
- 注释写 why；`# shortcut: <限制>, <何时升级>`。

## 领域红线
- 不诊断/不开药/不给剂量；解释用“提示/建议复查/建议就医”。
- 每条结论有 rule_code/rule_version/事实/来源/置信度；判定依据可查。
- 危急值强制“就医”，低置信度不降级；数据质量只加“待复核”。
- 阈值以 docs/05 示例为基线，标来源，需医学复核。
- 加密：姓名/手机/备注/指标值/OCR 原文/解释/计划正文 AES-GCM。
- 管理员默认不看健康数据。演示数据合成。
