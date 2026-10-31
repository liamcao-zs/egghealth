$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
docker compose stop app
Compress-Archive -Path ".\data\*" -DestinationPath ".\backup-data-$stamp.zip"
docker compose start app
Write-Host "已备份到 backup-data-$stamp.zip"
Write-Host "重要：请同时离线备份 .env 中的 APP_CRYPTO_KEY；丢失后备份不可读。" -ForegroundColor Yellow
