# 康迹 HealthTrace · 项目结构说明

> 更新：2026-11-17
> 平台变更：老师已确认**用户端必须是安卓**。项目从“Windows 浏览器”调整为：
> **Android 用户端（Capacitor）+ Windows 后台管理（桌面 EXE）+ 原有 FastAPI/SQLite 后端**。
> 后端、规则、加密、OCR 解析器、测试均复用，不重写。

---

## 1. 当前目录

```text
F:\RJGCkeshe
├─ app/                         FastAPI 后端（唯一后端，Android/Windows 共用）
│  ├─ api/                      路由：auth/members/reports/ocr/trends/risk/plans/articles/admin
│  ├─ services/                 用例/事务：报告、OCR、风险、计划、后台
│  ├─ agents/                   FactBuilder、规则 AST、引擎、冲突、置信度、解释、评测
│  ├─ ocr/                      PaddleOCR 懒加载、A/B/C 解析器、校验、评测
│  ├─ core/                     配置、SQLite、AES-GCM、JWT、审计、错误
│  ├─ domain/                   15 表模型、值对象、风险/计划模板
│  ├─ repositories/             SQLAlchemy 仓储
│  ├─ schemas/                  Pydantic DTO
│  ├─ seed*.py                  指标/区间/规则/文章/演示数据
│  └─ main.py                   FastAPI + 静态 SPA 托管
├─ tests/                       pytest + httpx/TestClient（90 项）
├─ frontend/
│  ├─ src/                      React 用户端 + 后台页面（Web 与 Android 共用）
│  ├─ public/
│  ├─ dist/                     构建产物（gitignored）
│  ├─ capacitor.config.ts       Android 壳配置
│  ├─ android/                  Capacitor 7 生成的 Android 工程
│  └─ package.json              含 @capacitor/core/cli/android
├─ desktop_admin/               Windows 管理端 PyWebView 壳（源码）
├─ demo-data/ocr/                9 张合成 OCR 图 + 标注（A/B/C 各 3）
├─ prompts/                     给其他编码 Agent 的交接提示词
├─ scripts/                     启动/重置/备份/评测/浏览器 smoke/医学复核导出
├─ docs/                        课程文档（只读，不作为实现修改对象）
├─ data/                        SQLite + uploads（gitignored）
├─ Dockerfile                   Python 3.11 单容器后端
├─ docker-compose.yml           单 app 服务 + ./data
├─ requirements.txt             核心后端依赖
├─ requirements-ocr.txt         PaddleOCR 可选依赖（未真机验证）
├─ README.md                    运行入口
├─ NIGHT_RUN_REPORT.md          夜间执行与验证真实记录
├─ MANUAL_QA_CHECKLIST.md        手动点击验收清单（未执行）
├─ MEDICAL_REVIEW.md             医学复核清单（待复核）
├─ PROJECT_STRUCTURE.md          本文件
├─ ANDROID_BUILD.md              Android 工具链/构建/联调
├─ WINDOWS_ADMIN.md              Windows EXE 交付与验收
├─ AGENT_PROMPTS.md              Agent 交接索引
├─ prompts/                      Android / Windows / 前端动效 / 后端验证提示词
├─ AGENTS.md / CLAUDE.md         Agent 工作规则
├─ release/                      APK/EXE 交付产物（gitignored）
├─ qa-screenshots/               Edge smoke 证据（gitignored）
└─ 课程 PDF / 题目8.txt / 前端提示词.txt   用户原始文件，只读
```

> `frontend/android/app/src/main/assets/public/` 是 `cap sync` 生成物，已忽略；构建前需重新同步。
> `frontend/android/local.properties` 由 Android Studio/SDK 生成，已忽略。

---

## 2. 三个交付端

| 端 | 技术 | 状态 | 说明 |
|---|---|---|---|
| Android 用户端 | React 18 + Capacitor 7 + Android WebView | **APK 已构建（debug）** | 复用现有用户页面；登录页可填写 Windows 后端地址 |
| Windows 后台管理 | FastAPI 托管 React 后台 + PyWebView/PyInstaller EXE | **EXE 已构建** | 桌面壳只加载现有后台；后端仍为同一 FastAPI |
| 后端 | Python 3.11 + FastAPI + SQLite | **可运行，测试通过** | Android 与 Windows 共用；单容器 + `./data` |

### 运行拓扑

```text
Android APK (Capacitor WebView)
        │  http://<Windows-LAN-IP>:8080/api/v1
        ▼
Windows: FastAPI / Docker :8080
   ├── SQLite data/healthtrace.db
   ├── AES-GCM uploads
   └── PaddleOCR（可选，懒加载）

Windows Admin EXE (WebView2 壳)
        │  http://127.0.0.1:8080
        └── 同一 FastAPI /admin
```

- Android 真机与 Windows 电脑必须在同一局域网；Windows 防火墙放行 8080。
- 模拟器默认 `http://10.0.2.2:8080/api/v1`；真机在登录页填 `http://<电脑IP>:8080/api/v1`。
- 不支持公网/HTTPS 生产部署；课程演示用本地 HTTP。
- 后台管理员默认不能查看家庭成员健康数据。

---

## 3. 关键边界（不要改）

1. **后端业务逻辑不重写**：规则引擎、AES-GCM、OCR 解析器、15 表、API 契约全部复用。
2. **Android 是展示层**：Capacitor 壳只做打包、网络地址、文件/相机桥接；不复制一套后端。
3. **Windows 后台 EXE 是壳**：不另建数据库、不绕过 FastAPI 鉴权。
4. **前端动效由其他 Agent 负责**：本仓库当前不继续堆动效；提示词见 `prompts/frontend-motion.md`。
5. **docs/ 只读**；课程 PDF、`题目8.txt`、`前端提示词.txt` 不修改、不删除。
6. **不提交** `.env`、`data/`、真实报告、`node_modules`、APK、EXE 产物、`qa-screenshots/`。

---

## 4. 当前构建状态

| 项 | 状态 | 证据/路径 |
|---|---|---|
| 后端 pytest | 通过 | 90 passed |
| 前端 Web build | 通过 | `frontend/dist`，初始 gzip 约 124KB |
| 前端流程 smoke | 通过（页面加载） | `qa-screenshots/browser-smoke.json` 14/14，非完整点击 E2E |
| Capacitor Android 工程 | 已生成 | `frontend/android` |
| JDK 21 | 已安装 | `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot` |
| Android SDK 35 / Build-Tools 35.0.0 | 已安装 | `C:\Users\c\AppData\Local\Android\Sdk` |
| APK（debug） | **已构建** | `release/HealthTrace-1.0-debug.apk`（4.2MB） |
| Windows 管理 EXE | **已构建** | `release/HealthTraceAdmin.exe`（16MB） |
| Docker build/run | **BLOCKED** | Docker daemon 未启动 |
| PaddleOCR 真机 | **BLOCKED** | 依赖 Docker/环境 |

---

## 5. 下一步顺序

1. **Android**：SDK/cleartext/`assembleDebug` 已完成 → 待真机/模拟器连接后端测试。
2. **Windows EXE**：PyWebView/PyInstaller 壳已构建并通过“加载 /login”启动检查 → 待完整登录/CRUD 点击验证。
3. **前端动效**：交给其他 Agent，按 `prompts/frontend-motion.md` 实现，不改 API/业务。
4. **Docker/OCR**：Docker Desktop 手动启动后重新验证；OCR 真机另做。
5. **医学复核**：`MEDICAL_REVIEW.md` 待医学背景人员签字。

---

## 6. 相关文档

- [README.md](README.md) — 启动、账号、运行
- [ANDROID_BUILD.md](ANDROID_BUILD.md) — Android 工具链/构建/联调
- [WINDOWS_ADMIN.md](WINDOWS_ADMIN.md) — Windows EXE 交付规划
- [AGENT_PROMPTS.md](AGENT_PROMPTS.md) — Agent 交接提示词索引
- [NIGHT_RUN_REPORT.md](NIGHT_RUN_REPORT.md) — 已验证/未验证的真实记录
- [MANUAL_QA_CHECKLIST.md](MANUAL_QA_CHECKLIST.md) — 手动验收
- [MEDICAL_REVIEW.md](MEDICAL_REVIEW.md) — 18 规则/区间复核表
