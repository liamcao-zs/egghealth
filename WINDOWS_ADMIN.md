# Windows 后台管理 · 桌面 EXE 交付

> 更新：2026-11-17
> 目标：Windows 上的“EggHealth”后台管理桌面入口，管理员维护指标库、参考区间、建议文案、规则只读、审计/统计。
> 状态：**PyWebView + PyInstaller EXE 已构建；已验证启动并加载 /login；后台页面已在浏览器完成登录与指标/规则/文案/审计浏览，EXE 复用同一页面。**

---

## 1. 交付边界

推荐采用 **WebView2 桌面壳**：

```text
EggHealthAdmin.exe
  └── 打开 http://127.0.0.1:8080/login
        └── FastAPI / React 后台（现有代码）
              └── SQLite data/healthtrace.db
```

- 管理端仍由 FastAPI 鉴权；桌面壳**不保存密码、不绕过 admin 角色**。
- 后端可以用 Docker Compose 或 `uvicorn` 在 Windows 上运行。
- 第一版不做“把 Python 后端完全打进 EXE”；如果需要单文件自包含，另立任务。
- 不引入第二套数据库、不复制后台逻辑。

---

## 2. 技术选择

### 已采用：PyWebView + PyInstaller

理由：

- 项目已经是 Python 后端，桌面壳也留在 Python，避免再引入 Electron/Chromium 打包。
- Windows 10/11 自带 Edge WebView2 运行时（若缺失可安装）。
- 只需要一个窗口 + URL 加载 + 错误页，不需要 Node 桌面构建链。
- 体积比 Electron 小，符合课程交付。

> docs 原本不推荐 Tauri EXE；老师现在要求 Windows 管理端，因此这是最小的桌面壳方案。若 WebView2 在目标机器不可用，再考虑 Electron 作为备选。

---

## 3. 已实现目录

```text
desktop_admin/
├─ main.py                 # PyWebView 窗口、URL 配置、错误提示
├─ requirements-desktop.txt
├─ server_url.example.txt  # 默认 http://127.0.0.1:8080
├─ build.ps1               # PyInstaller 构建脚本
└─ README.md               # 使用说明
```

运行时读取顺序：

1. 环境变量 `HEALTHTRACE_ADMIN_URL`
2. 同目录 `server_url.txt`
3. 默认 `http://127.0.0.1:8080`

窗口建议：1440×900，最小 1024×720，标题“EggHealth · 后台管理”。

若后端不可达：

- 显示本地错误页：“后台服务未启动。请先运行 `docker compose up -d` 或 `uvicorn app.main:app --host 127.0.0.1 --port 8080`。”
- 提供“重新连接”按钮。
- 不显示 Python/网络堆栈。

---

## 4. 构建命令（已完成）

```powershell
cd F:\RJGCkeshe\desktop_admin
python -m pip install -r requirements-desktop.txt
.\build.ps1
# 产物：desktop_admin\dist\EggHealthAdmin.exe
```

依赖大致：

```text
pywebview
pyinstaller
```

构建前需要：

- Windows 10/11；
- WebView2 Runtime（Edge 已安装通常已有）；
- 后端已启动，或 EXE 启动后提示用户启动。

> 已构建产物：`release/EggHealthAdmin.exe`（约 16MB）。`desktop_admin/dist/` 为本地构建目录，可随时由 `build.ps1` 重新生成。
> 不把 `.env`、数据库、密钥打进 EXE。后端仍使用项目根 `.env` 和 `./data`。
> 如果要做自包含后端，需要单独评审，避免把演示数据/密钥带入安装包。

---

## 5. 验收清单（部分执行）

- [x] EXE 可启动并实际请求 `/login`、静态资源（启动检查）
- [x] 默认地址可配置
- [x] 后端未启动时显示中文错误和重试按钮（代码已实现）
- [x] admin 登录成功（浏览器验证；EXE 加载同一页面）
- [ ] 指标库/参考区间/建议文案可维护
- [ ] 规则集只读可查
- [ ] 审计日志/统计可见
- [ ] 普通用户不能进入后台（后端 403）
- [ ] 不展示健康值明文；日志无 PII
- [ ] EXE 不包含 `.env`/data/真实报告
- [ ] 1280/1440 不破版

---

## 6. 风险

- PyInstaller 单文件 EXE 可能被杀毒软件误报（课程演示可接受，需说明）。
- WebView2 Runtime 在极老 Windows 10 上可能缺失；需要安装说明。
- 仅做壳时，使用者仍需先启动 Docker/uvicorn；这与“一键”有差距。
- 若老师要求“后台也必须是完整桌面应用、双击即用”，需另做后端自包含打包（体积/密钥/更新更复杂）。
