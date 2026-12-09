$ErrorActionPreference = "Stop"

$mysqlExe = "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysqld.exe"
$mysqlIni = "C:\wamp64\bin\mysql\mysql8.4.7\my.ini"
$backendDir = Join-Path $PSScriptRoot "backend"
$pythonExe = Join-Path $backendDir ".venv\Scripts\python.exe"

# Ensure MySQL is listening on 3306
$mysqlRunning = Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue
if (-not $mysqlRunning) {
    Write-Host "Starting MySQL 8.4..." -ForegroundColor Cyan
    Start-Process -FilePath $mysqlExe -ArgumentList "--defaults-file=`"$mysqlIni`"" -WindowStyle Minimized
    Start-Sleep -Seconds 3
}

$lanIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -notmatch "Loopback|vEthernet" -and $_.IPAddress -notlike "169.254.*" } |
    Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host ""
Write-Host "AttendTrack Web (PWA + FastAPI + MySQL) starting..." -ForegroundColor Green
Write-Host "Laptop URL : http://localhost:8000" -ForegroundColor Yellow
if ($lanIp) {
    Write-Host "Phone URL  : http://${lanIp}:8000  (same Wi-Fi)" -ForegroundColor Yellow
}
Write-Host ""

Set-Location $backendDir
& $pythonExe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
