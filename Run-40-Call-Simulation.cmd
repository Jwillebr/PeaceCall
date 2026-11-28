@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo The direct simulation runner needs Node.js. It was available when this setup was prepared.
  if /I not "%~1"=="--no-pause" pause
  exit /b 1
)
node "%~dp0windows\run-simulation.cjs"
set "PeaceCallRunExit=%errorlevel%"
if /I not "%~1"=="--no-pause" pause
exit /b %PeaceCallRunExit%
