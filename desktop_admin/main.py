from __future__ import annotations

import os
import sys
import urllib.request
from pathlib import Path

import webview

APP_TITLE = "EggHealth · 后台管理"
DEFAULT_URL = "http://127.0.0.1:8080"


def app_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def configured_url() -> str:
    from_env = os.environ.get("HEALTHTRACE_ADMIN_URL", "").strip()
    if from_env:
        return from_env.rstrip("/")
    for name in ("server_url.txt", "server_url.example.txt"):
        path = app_dir() / name
        if path.is_file():
            value = path.read_text(encoding="utf-8").strip()
            if value:
                return value.rstrip("/")
    return DEFAULT_URL


def backend_ready(base_url: str) -> bool:
    try:
        with urllib.request.urlopen(
            f"{base_url}/api/v1/health", timeout=3
        ) as response:
            return response.status == 200
    except Exception:
        return False


def error_html(base_url: str) -> str:
    login_url = f"{base_url}/login"
    return f"""<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>{APP_TITLE}</title>
<style>
html,body{{height:100%;margin:0}}
body{{font-family:"Segoe UI","Microsoft YaHei",sans-serif;background:#fff;color:#17171a;
display:flex;align-items:center;justify-content:center}}
.box{{width:520px;border:1px solid #e9e9ec;border-radius:10px;padding:32px}}
h1{{font-size:20px;font-weight:500;margin:0 0 8px}}
p{{font-size:14px;line-height:1.7;color:#6a6a73;margin:0 0 10px}}
code{{background:#f7f7f8;padding:2px 5px;border-radius:4px;color:#17171a}}
button{{height:36px;padding:0 14px;border:0;border-radius:8px;background:#10695c;
color:#fff;font-size:14px;cursor:pointer}}
button:hover{{background:#0d5a4f}}
</style></head>
<body><div class="box">
<h1>后台服务未启动</h1>
<p>请先在 Windows 上启动 FastAPI：</p>
<p><code>docker compose up -d</code> 或 <code>uvicorn app.main:app --host 127.0.0.1 --port 8080</code></p>
<p>当前地址：<code>{base_url}</code></p>
<p>也可以修改 EXE 同目录的 <code>server_url.txt</code> 后重启。</p>
<button onclick="location.href='{login_url}'">重新连接</button>
</div></body></html>"""


def main() -> None:
    base_url = configured_url()
    if backend_ready(base_url):
        webview.create_window(
            APP_TITLE,
            f"{base_url}/login",
            width=1440,
            height=900,
            min_size=(1024, 720),
        )
    else:
        webview.create_window(
            APP_TITLE,
            html=error_html(base_url),
            width=900,
            height=620,
            min_size=(720, 520),
        )
    webview.start(debug=False)


if __name__ == "__main__":
    main()
