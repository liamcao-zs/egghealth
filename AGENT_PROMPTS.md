# Agent 交接提示词索引

> 更新：2026-11-17
> 目的：把“安卓用户端 / Windows 管理 EXE / 前端动效 / Docker+OCR 验证”分别交给不同 Agent，互不越界。
> 所有 Agent 必须先读 [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) 与 [NIGHT_RUN_REPORT.md](NIGHT_RUN_REPORT.md)。

---

## 1. 角色边界

| Agent | 负责 | 不负责 |
|---|---|---|
| Android Agent | Capacitor 工程、Android SDK、APK、真机联调 | 后端业务、规则、数据库 |
| Windows EXE Agent | PyWebView/PyInstaller 桌面壳、EXE 构建 | 改写后台页面、后端鉴权 |
| Frontend Motion Agent | 动效系统、微交互、无障碍 | 业务逻辑、API、数据库 |
| Backend Verification Agent | Docker/OCR/测试验证 | Android/EXE/UI 重构 |

**所有 Agent 的共同铁律**

- 不改技术栈核心：Python 3.11 + FastAPI + SQLite；React 18 + TS + Vite；Capacitor 仅做 Android 壳。
- 不重写已通过测试的业务逻辑。
- 不伪造 Docker/OCR/浏览器/APK/EXE 结果；失败写 BLOCKED + 原因。
- 不提交 `.env`、`data/`、真实报告、`node_modules`、APK、EXE、截图。
- 不 push GitHub；不改 `docs/`、课程 PDF、`题目8.txt`、`前端提示词.txt`。
- 医学阈值全部标“待医学复核”，不得写“已复核”。
- 动效必须遵守 `docs/08`；危急值禁止呼吸/脉冲。

---

## 2. 提示词文件

| 文件 | 用法 |
|---|---|
| [prompts/android-capacitor.md](prompts/android-capacitor.md) | 交给 Android 构建 Agent |
| [prompts/windows-admin.md](prompts/windows-admin.md) | 交给 Windows EXE Agent |
| [prompts/frontend-motion.md](prompts/frontend-motion.md) | 交给前端动效 Agent；桌面副本：`C:\Users\c\Desktop\康迹_前端动效生成提示词.md` |
| [prompts/backend-verification.md](prompts/backend-verification.md) | 交给 Docker/OCR 验证 Agent |

---

## 3. 一键交接话术

### Android

> 你是 HealthTrace Lite 的 Android 交付 Agent。先读 `PROJECT_STRUCTURE.md`、`ANDROID_BUILD.md`、`CLAUDE.md`。只做 Capacitor Android 构建和联调，不改后端/规则/加密。先检查 JDK 21 和 Android SDK，再补 manifest cleartext，执行 `npm run build && npx cap sync android && cd android && .\gradlew.bat assembleDebug`。必须给出真实 APK 路径、安装/登录/成员/报告/趋势/风险/计划/OCR 降级结果；失败写 BLOCKED，不伪造 APK。

### Windows 管理 EXE

> 你是 HealthTrace Lite 的 Windows 管理端 Agent。先读 `WINDOWS_ADMIN.md` 和 `PROJECT_STRUCTURE.md`。只在 `desktop_admin/` 实现最小 WebView2/PyInstaller 壳，默认打开 `http://127.0.0.1:8080/login`；不改后端/后台页面。后端不可达时显示中文错误和重试。构建 `HealthTraceAdmin.exe`，不打包 `.env`/data。必须给出真实构建/启动结果；失败写 BLOCKED。

### 前端动效

> 你是 HealthTrace Lite 的前端动效 Agent。读 `prompts/frontend-motion.md`，只改表现层。不要改 API/业务/权限。动效必须克制、≤280ms、支持 reduced-motion、无渐变/玻璃/emoji/spinner/shimmer，危急值禁止脉冲。完成 `npm run build` 和 375/1280 验证，输出文件清单和动效 token。

### Docker/OCR

> 你是 HealthTrace Lite 的后端验证 Agent。先读 `NIGHT_RUN_REPORT.md`。必须在用户手动启动 Docker Desktop 后验证 build/up/health/login/restart 持久化；OCR 只在 `INSTALL_OCR=true` 构建成功后验证 A/B/C。不得把解析器 fixture 当真实 OCR。失败写 BLOCKED。

---

## 4. 当前交接状态

- Android：Capacitor 工程、JDK 21、Android SDK 35 已完成；**debug APK 已构建**，未真机/模拟器运行。
- Windows EXE：**已构建**，启动能加载 `/login`；完整 admin 点击验收未执行。
- 前端动效：**未开始**，提示词已生成。
- Docker/OCR：**BLOCKED**（Docker daemon 未启动；PaddleOCR 未真机）。
- 前端 Web build / pytest：已验证；详见 `NIGHT_RUN_REPORT.md`。
