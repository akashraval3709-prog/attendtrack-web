$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$frontend = Join-Path $root "frontend"
$android = Join-Path $root "android"
$www = Join-Path $android "app\src\main\assets\www"
$downloadsDir = Join-Path $frontend "public\downloads"

Write-Host "1. Building frontend production bundle..."
Push-Location $frontend
npm run build
if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }
Pop-Location

Write-Host "2. Syncing dist/ to Android assets/www (excluding downloads/)..."
if (Test-Path $www) { Remove-Item $www -Recurse -Force }
New-Item -ItemType Directory -Force -Path $www | Out-Null
Get-ChildItem (Join-Path $frontend "dist") | Where-Object { $_.Name -ne "downloads" } | ForEach-Object {
    Copy-Item $_.FullName -Destination (Join-Path $www $_.Name) -Recurse -Force
}

Write-Host "3. Building signed release APK..."
Push-Location $android
.\gradlew.bat assembleRelease
if ($LASTEXITCODE -ne 0) { throw "Gradle release build failed" }
Pop-Location

$apkOut = Join-Path $android "app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apkOut)) { throw "APK output not found at $apkOut" }

New-Item -ItemType Directory -Force -Path $downloadsDir | Out-Null
$apkPublic = Join-Path $downloadsDir "AttendTrack.apk"
Copy-Item $apkOut $apkPublic -Force

$sizeMb = [Math]::Round((Get-Item $apkPublic).Length / 1MB, 2)
Write-Host "Done! Signed APK ($sizeMb MB) saved to: $apkPublic"
