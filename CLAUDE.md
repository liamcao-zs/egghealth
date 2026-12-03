# EggHealth Lite · 项目宪法

个人体检报告追踪与健康风险预警系统；**Android 用户端 + Windows 后台管理**；单 Docker 容器；3 人选修课（曹立硕、胡祺、傅万涛）。
家庭成员 → 报告/OCR → 趋势 → 规则引擎三级风险（关注/复查/就医）→ 科普/计划；
管理员在 Windows 维护指标库、参考区间、建议文案；规则只读 + 判定依据。
**平台变更（2026-11-17）**：老师确认安卓用户端为硬性要求。采用 Capacitor 包现有 React，不重写后端；
Windows 管理端做桌面 EXE 壳（规划 PyWebView/PyInstaller）。
**不做**：诊断、开药、剂量、医院对接、真实患者数据、iOS（除非老师另行要求）。

## 技术栈（不要换）
Python 3.11 + FastAPI + SQLAlchemy 2 + SQLite + Pydantic v2；
PyJWT + argon2-cffi + cryptography AES-GCM；
PaddleOCR CPU 进程内懒加载；
React 18 + TypeScript + Vite + Tailwind 3.4 + Recharts 2 +
TanStack Query + React Router + RHF + Zod；
Capacitor 7 Android（用户端，复用 React）+ JDK 21 + Android SDK；
Windows 管理 EXE（PyWebView + PyInstaller 规划）；
pytest + httpx；单 Docker 容器 + ./data 卷。

## 命令
```bash
.venv/Scripts/python -m pytest -q
cd frontend && npm run build
uvicorn app.main:app --reload --port 8080
docker compose up -d --build

# Android（SDK 装好后）
cd frontend
npm run build
npx cap sync android
cd android && .\gradlew.bat assembleDebug

# Windows 管理 EXE（待实现）
# desktop_admin/build.ps1
```

## 规则
- api → services → repositories；路由不写 SQL/规则/加密；ORM 不直接返回。
- 领域类/值对象/仓储/服务/规则引擎；不要一个大 main.py。
- 事务在 service；OCR 不在事务里；日志不记姓名/值/原文。
- 前端 strict TS/禁止 any/Tailwind token/六态/空错加载/无障碍。
- Android 用户端通过 `frontend/src/lib/server-config.ts` 配置 Windows 后端地址；模拟器 `10.0.2.2`，真机局域网 IP。
- 后端 CORS 明确允许 Capacitor 的 `http://localhost`，不要用 `*`。
- 前端视觉以 `frontend/paper-prototype/` 为设计基准；动效克制、可关闭，不用动效改业务/API。
- 注释写 why；`# shortcut: <限制>, <何时升级>`。

## 领域红线
- 不诊断/不开药/不给剂量；解释用“提示/建议复查/建议就医”。
- 每条结论有 rule_code/rule_version/事实/来源/置信度；判定依据可查。
- 危急值强制“就医”，低置信度不降级；数据质量只加“待复核”。
- 阈值以 docs/05 示例为基线，标来源，需医学复核。
- 加密：姓名/手机/备注/指标值/OCR 原文/解释/计划正文 AES-GCM。
- 管理员默认不看健康数据。演示数据合成。
