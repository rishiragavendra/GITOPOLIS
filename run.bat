@echo off
setlocal EnableExtensions
title Gitopolis
cd /d "%~dp0"

echo.
echo   GITOPOLIS
echo   Every commit builds your world.
echo.

where node >nul 2>nul || (echo   Node.js is not installed. Get version 20.9 or newer from https://nodejs.org then run this again. & goto :fail)
where npm >nul 2>nul || (echo   npm was not found. Reinstall Node.js from https://nodejs.org then run this again. & goto :fail)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=9)?0:1)" || (echo   This needs Node.js 20.9 or newer. You have: & node -v & goto :fail)

if not exist "node_modules\next\package.json" (
  echo   First run: installing packages. This takes a minute or two.
  call npm install --no-fund --no-audit || (echo   Installing packages failed. Check your internet connection and the messages above. & goto :fail)
)

if exist ".env.local" (
  echo   Using settings from .env.local
) else (
  echo   No .env.local found, and that is fine: real public activity works without one.
  echo   For exact calendars, copy .env.example to .env.local and add a GITHUB_TOKEN.
)

if /i "%~1"=="build" (
  call npm run build || goto :fail
  echo   Production build ready. Start it with: npm run start
  goto :eof
)

echo.
echo   Starting. Your browser opens when the city is ready. Close this window to stop.
echo.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){try{$r=Invoke-WebRequest 'http://localhost:3000/api/health' -UseBasicParsing -TimeoutSec 2;if($r.Content -match 'githubData'){Start-Process 'http://localhost:3000';break}}catch{};Start-Sleep 1}"
call npm run dev -- --port 3000
if errorlevel 1 (echo   The server stopped with an error. If port 3000 is busy, close the other program and try again. & goto :fail)
goto :eof

:fail
echo.
pause
exit /b 1
