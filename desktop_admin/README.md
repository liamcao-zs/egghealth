# Windows 后台管理桌面壳（待实现）

> 目录先占位，实施计划见 [../WINDOWS_ADMIN.md](../WINDOWS_ADMIN.md)。

计划内容：

- `main.py`：PyWebView 窗口，默认加载 `http://127.0.0.1:8080/login`
- `server_url.example.txt`：后端地址配置
- `build.ps1`：PyInstaller 构建 `HealthTraceAdmin.exe`
- 不改 FastAPI 鉴权、不绕过 admin 角色、不打包 `.env`/`data/`

状态：**未实现、未构建 EXE**。
