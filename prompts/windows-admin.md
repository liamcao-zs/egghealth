# Windows 管理端 EXE Agent 提示词

> 复制本文件给 Windows 打包 Agent。项目根：`F:\RJGCkeshe`。

## 背景

用户端是 Android；Windows 负责后台管理。现有 FastAPI + React 后台已完成，只需一个 Windows 桌面 EXE 壳，不要重做后台页面或数据库。

## 先读

- `WINDOWS_ADMIN.md`
- `PROJECT_STRUCTURE.md`
- `frontend/src/pages/admin-*`
- `app/api/admin.py`
- `CLAUDE.md`

## 推荐实现

`desktop_admin/`：

- PyWebView + PyInstaller；
- 默认打开 `http://127.0.0.1:8080/login`；
- 支持 `HEALTHTRACE_ADMIN_URL` 或 `server_url.txt`；
- 后端不可达时显示中文错误 + 重试；
- 不打包 `.env`、`data/`、真实报告；
- 不绕过 FastAPI admin 鉴权。

如果 WebView2 不可用，可以记录 BLOCKED 并说明；不要偷偷改成 Electron/Tauri 大依赖，先征得用户同意。

## 任务

1. 检查 WebView2 Runtime（Windows 10/11 Edge 通常已有）。
2. 创建 `desktop_admin/main.py`、`requirements-desktop.txt`、`server_url.example.txt`、`build.ps1`。
3. 窗口 1440×900，最小 1024×720；标题“康迹 · 后台管理”。
4. 默认地址可改；后端未启动有中文错误/重试。
5. 用 PyInstaller 构建 `HealthTraceAdmin.exe`。
6. 启动后端，实际打开 EXE，admin 登录，检查指标库/参考区间/建议文案/规则只读/审计。
7. 记录真实 EXE 路径、构建命令、启动结果、窗口截图。

## 禁止

- 不改后端/API/数据库/权限；
- 不打包 `.env`/data/真实报告；
- 不把普通 User 账号变成 admin；
- 不伪造 EXE 构建/启动结果；
- 不提交 EXE 到 Git。

## 输出

文件清单、构建命令、EXE 路径、真实启动/登录结果、BLOCKED、跳过/没检查/风险。
