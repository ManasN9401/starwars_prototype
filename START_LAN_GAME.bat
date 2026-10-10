@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found.
  echo Install Node.js LTS from nodejs.org, then run this file again.
  pause
  exit /b 1
)
echo Starting Duel of Mustafar v1.83 LAN server on port 5500...
set "PORT=5500"
node server.js
pause
