@echo off
setlocal
set "NODE_OPTIONS="
set "NODE_PATH="
if "%~1"=="" (
  "%~dp0runtime\node.exe" "%~dp0portable\studio.mjs" start
  if errorlevel 1 pause
  exit /b
)
"%~dp0runtime\node.exe" "%~dp0portable\studio.mjs" %*
exit /b %errorlevel%
