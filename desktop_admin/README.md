# Windows 后台管理桌面壳

> 状态：**EXE 已构建**；启动后能加载 `http://127.0.0.1:8080/login` 与静态资源；完整 admin CRUD 点击验收未执行。

## 功能

- 打开现有 FastAPI/React 后台的 `/login`；
- 默认后端 `http://127.0.0.1:8080`；
- 支持环境变量 `HEALTHTRACE_ADMIN_URL` 或同目录 `server_url.txt`；
- 后端不可达时显示中文错误和“重新连接”；
- 不打包 `.env` / `data/`；不绕过 admin 鉴权。

## 安装与构建

```powershell
cd F:\RJGCkeshe\desktop_admin
python -m pip install -r requirements-desktop.txt
.\build.ps1
# 产物：dist\HealthTraceAdmin.exe
```

后端先启动：

```powershell
cd F:\RJGCkeshe
uvicorn app.main:app --host 127.0.0.1 --port 8080
# 或 docker compose up -d
```

把 `server_url.example.txt` 复制为 `server_url.txt` 可改后端地址。管理后台使用 `admin / Admin@2026`。

## 已知限制

- 需要 Windows WebView2 Runtime（Windows 10/11 + Edge 通常已有）。
- EXE 是壳，不内嵌 Python 后端；仍需先启动 Docker/uvicorn。
- PyInstaller 单文件可能被杀毒软件误报。
- 未在干净 Windows 机器验证。

详见 [../WINDOWS_ADMIN.md](../WINDOWS_ADMIN.md)。
