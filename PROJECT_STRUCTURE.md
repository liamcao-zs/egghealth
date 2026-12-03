# EggHealth · 项目结构说明

> 更新：2026-12-04
> 平台：**Android 用户端（Capacitor）+ Windows 后台管理（PyWebView EXE）+ FastAPI/SQLite 后端**。
> 团队：曹立硕（组长/架构师）、胡祺（配置管理员）、傅万涛（测试经理）。

---

## 1. 当前目录

```text
F:\RJGCkeshe
├─ app/                         FastAPI 后端（Android/Windows 共用）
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
├─ tests/                       pytest + httpx/TestClient（90 项）+ Agent 80 例 + OCR 9 张
├─ frontend/
│  ├─ src/                      React 用户端 + 后台页面（Web 与 Android 共用）
│  ├─ paper-prototype/          纸艺前端静态原型（设计基准）
│  ├─ public/                   字体、logo
│  ├─ dist/                     构建产物（gitignored）
│  ├─ capacitor.config.ts       Android 壳配置
│  ├─ android/                  Capacitor 7 生成的 Android 工程
│  └─ package.json              含 @capacitor/core/cli/android
├─ desktop_admin/               Windows 管理端 PyWebView 壳（源码 + build.ps1）
├─ demo-data/ocr/               9 张合成 OCR 图 + 标注（A/B/C 各 3）
├─ scripts/                     启动/重置/备份/评测/浏览器 smoke/医学复核导出
├─ docs/                        课程报告/答辩文档
├─ data/                        SQLite + uploads（gitignored）
├─ Dockerfile                   Python 3.11 单容器后端
├─ docker-compose.yml           单 app 服务 + ./data
├─ requirements.txt             核心后端依赖
├─ requirements-ocr.txt         PaddleOCR 可选依赖（3.1.0）
├─ README.md                    运行入口
├─ MANUAL_QA_CHECKLIST.md       手动点击验收清单
├─ MEDICAL_REVIEW.md            医学复核清单（待复核）
├─ PROJECT_STRUCTURE.md         本文件
├─ ANDROID_BUILD.md             Android 工具链/构建/联调
├─ WINDOWS_ADMIN.md             Windows EXE 交付与验收
├─ AGENTS.md / CLAUDE.md        Agent 工作规则
├─ release/                     APK/EXE 交付产物（gitignored）
└─ 课程 PDF / 题目8.txt   用户原始文件，只读
```

> `frontend/android/app/src/main/assets/public/` 是 `cap sync` 生成物，已忽略；构建前需重新同步。
> `frontend/android/local.properties` 由 Android Studio/SDK 生成，已忽略。

---

## 2. 三个交付端

| 端 | 技术 | 状态 | 说明 |
|---|---|---|---|
| Android 用户端 | React 18 + Capacitor 7 + Android WebView | **APK 已构建；模拟器登录/浏览通过** | 复用现有用户页面；登录页可填写 Windows 后端地址 |
| Windows 后台管理 | FastAPI 托管 React 后台 + PyWebView/PyInstaller EXE | **EXE 已构建；加载后台通过** | 桌面壳只加载现有后台；后端仍为同一 FastAPI |
| 后端 | Python 3.11/3.12 + FastAPI + SQLite | **可运行，90 测试通过** | Android 与 Windows 共用；单容器 + `./data` |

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
4. **docs/ 是交付文档**；课程 PDF、`题目8.txt` 是用户原始文件，不修改、不删除。
5. **不提交** `.env`、`data/`、真实报告、`node_modules`、APK、EXE 产物。
6. 前端视觉以 `frontend/paper-prototype/` 为设计基准；旧版纯视觉条款已被纸艺方向取代，六态/无障碍/医学红线仍有效。

---

## 4. 当前构建状态

| 项 | 状态 | 证据/路径 |
|---|---|---|
| 后端 pytest | 通过 | 90 passed |
| 前端 Web build | 通过 | `frontend/dist` |
| 浏览器 E2E | 通过 | 登录→建档→OCR→校对→归档→风险→判定依据→趋势→计划→后台→手机视口 |
| Capacitor Android 工程 | 已生成 | `frontend/android` |
| JDK 21 | 已安装 | `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot` |
| Android SDK 35 / Build-Tools 35.0.0 | 已安装 | `C:\Users\c\AppData\Local\Android\Sdk` |
| APK（debug） | **已构建** | `release/EggHealth-1.0-debug.apk`（约 5.4MB） |
| Android 模拟器 | **通过** | Android 15 x86_64；登录、概览、报告、风险、计划 |
| Windows 管理 EXE | **已构建** | `release/EggHealthAdmin.exe`（16MB） |
| PaddleOCR 实机 | **通过** | A/B/C 各 3 行；置信度约 92%–99% |
| Docker build/run | **通过** | 无 OCR/OCR 镜像均已构建；Engine 29 需 buildx 回退 |

---

## 5. 下一步

1. **真机**：接 Android 手机，同一 Wi-Fi，填 `http://<电脑IP>:8080/api/v1`，复测登录/OCR 文件选择/相机。
2. **医学复核**：`MEDICAL_REVIEW.md` 待医学背景人员签字。
3. **P2**：规则在线 dry-run/发布回滚、LLM 解释润色（带护栏）、更多真实 OCR 样本。
4. **Docker/OCR**：`INSTALL_OCR=true` 可离线烘模型；本机已装 PaddleOCR 3.1。

---

## 6. 相关文档

- [README.md](README.md) — 启动、账号、运行
- [ANDROID_BUILD.md](ANDROID_BUILD.md) — Android 工具链/构建/联调
- [WINDOWS_ADMIN.md](WINDOWS_ADMIN.md) — Windows EXE 交付
- [MANUAL_QA_CHECKLIST.md](MANUAL_QA_CHECKLIST.md) — 手动验收
- [MEDICAL_REVIEW.md](MEDICAL_REVIEW.md) — 18 规则/区间复核表
- [docs/README.md](docs/README.md) — 课程文档索引
