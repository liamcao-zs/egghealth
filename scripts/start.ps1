$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "未找到 Docker。请先安装 Docker Desktop。"
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Error "Docker Desktop 未启动。请先手动启动 Docker Desktop，等待引擎就绪后再运行本脚本。"
}

function New-Key([int]$bytes) {
  $buffer = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Fill($buffer)
  [Convert]::ToBase64String($buffer)
}

if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
}

$content = Get-Content ".env" -Raw
$keyMatch = [regex]::Match($content, "(?m)^APP_CRYPTO_KEY=(.*)$").Groups[1].Value.Trim()
$jwtMatch = [regex]::Match($content, "(?m)^JWT_SECRET=(.*)$").Groups[1].Value.Trim()
$changed = $false
if (-not $keyMatch -or $keyMatch -eq "change-me-base64-32-bytes") {
  $content = $content -replace "APP_CRYPTO_KEY=.*", "APP_CRYPTO_KEY=$(New-Key 32)"
  $changed = $true
}
if ($jwtMatch.Length -lt 32 -or $jwtMatch -eq "change-me-at-least-32-characters") {
  $content = $content -replace "JWT_SECRET=.*", "JWT_SECRET=$(New-Key 48)"
  $changed = $true
}
if ($changed) {
  Set-Content ".env" $content -NoNewline
  Write-Host "已补齐 .env 密钥。请单独备份 APP_CRYPTO_KEY；丢失后密文不可恢复。" -ForegroundColor Yellow
}

$ocr = if ($env:INSTALL_OCR) { $env:INSTALL_OCR } else { "false" }
$mirror = if ($env:APT_MIRROR) { $env:APT_MIRROR } else { "deb.debian.org" }
$pipIndex = if ($env:PIP_INDEX_URL) { $env:PIP_INDEX_URL } else { "" }

docker compose build
if ($LASTEXITCODE -ne 0) {
  # Docker Engine 29's compose bake path fails before reading the Dockerfile;
  # buildx directly, then start the compose service from that image.
  Write-Host "docker compose build 失败，改用 buildx 直接构建……" -ForegroundColor Yellow
  docker buildx build --build-arg INSTALL_OCR=$ocr --build-arg APT_MIRROR=$mirror --build-arg PIP_INDEX_URL=$pipIndex -t rjgckeshe-app:latest --load .
  if ($LASTEXITCODE -ne 0) { Write-Error "docker buildx 构建失败" }
  docker compose up -d --no-build
} else {
  docker compose up -d
}
if ($LASTEXITCODE -ne 0) { Write-Error "docker compose 启动失败" }

$id = (docker compose ps -q app).Trim()
if (-not $id) { Write-Error "未找到 app 容器，请查看 docker compose logs。" }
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

Write-Host "EggHealth已启动：http://localhost:8080"
Write-Host "演示账号：demo / Demo@2026；管理员：admin / Admin@2026"
Write-Host "停止：docker compose down；重置演示：.\scripts\reset-demo.ps1"
