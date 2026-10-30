$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "未找到 Docker。请先安装 Docker Desktop。"
}
docker info | Out-Null

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  function New-Key([int]$bytes) {
    $buffer = New-Object byte[] $bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($buffer)
    [Convert]::ToBase64String($buffer)
  }
  $key = New-Key 32
  $jwt = New-Key 48
  $content = Get-Content ".env" -Raw
  $content = $content -replace "APP_CRYPTO_KEY=.*", "APP_CRYPTO_KEY=$key"
  $content = $content -replace "JWT_SECRET=.*", "JWT_SECRET=$jwt"
  Set-Content ".env" $content -NoNewline
  Write-Host "已生成 .env。请单独备份 APP_CRYPTO_KEY；丢失后密文不可恢复。" -ForegroundColor Yellow
}

docker compose up -d --build
if ($LASTEXITCODE -ne 0) { Write-Error "docker compose 启动失败" }

$id = (docker compose ps -q app).Trim()
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Seconds 2
  $status = docker inspect --format '{{.State.Health.Status}}' $id 2>$null
  if ($status -eq "healthy") { $ready = $true; break }
}
if (-not $ready) {
  docker compose logs --tail=100 app
  Write-Error "健康检查未通过，见上方日志。"
}

Write-Host "康迹已启动：http://localhost:8080"
Write-Host "演示账号：demo / Demo@2026；管理员：admin / Admin@2026"
Write-Host "停止：docker compose down；重置演示：.\scripts\reset-demo.ps1"
