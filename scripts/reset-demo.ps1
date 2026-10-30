$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
Write-Host "将删除 data/（SQLite 与上传文件），并重新生成演示数据。" -ForegroundColor Yellow
$answer = Read-Host "确认删除？输入 RESET"
if ($answer -ne "RESET") { Write-Host "已取消"; exit 0 }
docker compose down
Remove-Item -Recurse -Force "data" -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "data/uploads" | Out-Null
docker compose up -d --build
Write-Host "已重置。"
