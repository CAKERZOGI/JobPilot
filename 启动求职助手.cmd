@echo off
setlocal
cd /d "%~dp0"
set "edge=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%edge%" set "edge=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%edge%" exit /b 1
if exist "host\start.cmd" if exist "host\host.json" goto run
:install
pwsh -NoProfile -File "%~dp0install.ps1"
if errorlevel 1 (pause & exit /b 1)
:run
start "" "%edge%" --user-data-dir="%LOCALAPPDATA%\JobPilot\Edge" --no-first-run --no-default-browser-check --load-extension="%~dp0ext"

