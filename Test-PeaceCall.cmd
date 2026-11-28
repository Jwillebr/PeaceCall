@echo off
setlocal
where node >nul 2>nul
if errorlevel 1 (
  echo Automated tests need Node.js 22 or later. The simulator itself needs only your browser.
  pause
  exit /b 1
)
pushd "%~dp0"
node --test windows/tests/engine.test.cjs
set "PeaceCallTestExit=%errorlevel%"
popd
pause
exit /b %PeaceCallTestExit%
