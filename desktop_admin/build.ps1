$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$Python = Join-Path (Split-Path $PSScriptRoot -Parent) ".venv\Scripts\python.exe"
if (-not (Test-Path $Python)) { $Python = "python" }

& $Python -m pip install -r requirements-desktop.txt
if ($LASTEXITCODE -ne 0) { Write-Error "桌面依赖安装失败" }

& $Python -m PyInstaller `
  --noconfirm `
  --clean `
  --onefile `
  --windowed `
  --name HealthTraceAdmin `
  main.py
if ($LASTEXITCODE -ne 0) { Write-Error "PyInstaller 构建失败" }

Copy-Item "server_url.example.txt" "dist\\server_url.example.txt" -Force
Write-Host "构建完成：$PSScriptRoot\\dist\\HealthTraceAdmin.exe"
