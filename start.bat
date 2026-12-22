@echo off
rem Double-click to run the site on this computer.
setlocal
cd /d "%~dp0"
title AI Video Academy

set RESTART=
where node >nul 2>nul
if errorlevel 1 (
  echo Installing Node.js...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  set RESTART=1
)
where docker >nul 2>nul
if errorlevel 1 (
  echo Installing Docker Desktop...
  winget install -e --id Docker.DockerDesktop --accept-source-agreements --accept-package-agreements
  set RESTART=1
)
if defined RESTART (
  echo.
  echo Installation finished. Restart the computer, open Docker Desktop once,
  echo and then double-click start.bat again.
  pause
  exit /b 0
)

docker info >nul 2>nul
if errorlevel 1 (
  echo.
  echo Docker Desktop is not running. Open it, wait until it says it is running,
  echo and then double-click start.bat again.
  pause
  exit /b 1
)

call npm install
if errorlevel 1 goto failed
call npm run setup:local
if errorlevel 1 goto failed

start "" /min cmd /c "timeout /t 6 /nobreak >nul & start http://localhost:3000"
echo.
echo The site: http://localhost:3000   Keep this window open while using it.
call npm run dev
exit /b 0

:failed
echo.
echo Something went wrong. Copy the text above and send it to Claude.
pause
exit /b 1
