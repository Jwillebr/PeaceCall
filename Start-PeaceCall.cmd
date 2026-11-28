@echo off
setlocal
if not exist "%~dp0windows\index.html" (
  echo Peace Call files are missing. Extract the entire ZIP before starting.
  pause
  exit /b 1
)
start "" "%~dp0windows\index.html"
