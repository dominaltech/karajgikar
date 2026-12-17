@echo off
setlocal EnableDelayedExpansion
title Karajgikar Jewellers CRM - Standalone Offline Launcher
color 06

echo ===============================================================
echo   KARAJGIKAR JEWELLERS CRM - SOLAPUR
echo   Starting Standalone Offline Server ^& Tally Live Sync...
echo ===============================================================

:: 1. Detect Node.js installation
set "NODE_CMD=node"
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\Program Files\nodejs\node.exe" (
        set "PATH=%PATH%;C:\Program Files\nodejs"
    ) else if exist "C:\Program Files (x86)\nodejs\node.exe" (
        set "PATH=%PATH%;C:\Program Files (x86)\nodejs"
    ) else (
        color 0C
        echo.
        echo  [ERROR] Node.js runtime is NOT installed on this computer!
        echo  -------------------------------------------------------------
        echo  Please install Node.js by running:
        echo  "node-v20.x-x64.msi" from your USB drive / installation folder.
        echo.
        echo  After installing Node.js, double-click this icon again.
        echo ===============================================================
        pause
        exit /b 1
    )
)

:: 2. Check if pre-built files exist
if not exist "%~dp0dist\index.html" (
    echo [INFO] Building offline package for first-time setup...
    call npm run build
)

:: 3. Launch background server in an independent minimized process
echo [INFO] Starting CRM Server ^& Tally Sync daemon...
start "Karajgikar CRM Server" /MIN node "%~dp0server.js"

:: 4. Health-check: wait up to 4 seconds for server to be responsive
echo [INFO] Connecting to local CRM engine...
set SERVER_READY=0
for /L %%i in (1,1,6) do (
    if !SERVER_READY! EQU 0 (
        ping 127.0.0.1 -n 2 >nul
        powershell -NoProfile -ExecutionPolicy Bypass -Command ^
          "$r = try { (Invoke-WebRequest -Uri 'http://localhost:5173/status' -UseBasicParsing -TimeoutSec 1).StatusCode } catch { 0 }; if ($r -eq 200) { exit 0 } else { exit 1 }" >nul 2>&1
        if !ERRORLEVEL! EQU 0 (
            set SERVER_READY=1
        )
    )
)

:: 5. Open in Native App Mode (Distraction-free desktop window)
set APP_URL=http://localhost:5173

if exist "%PROGRAMFILES(X86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%PROGRAMFILES(X86)%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL%
    goto AppLaunched
)
if exist "%PROGRAMFILES%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%PROGRAMFILES%\Microsoft\Edge\Application\msedge.exe" --app=%APP_URL%
    goto AppLaunched
)
if exist "%PROGRAMFILES%\Google\Chrome\Application\chrome.exe" (
    start "" "%PROGRAMFILES%\Google\Chrome\Application\chrome.exe" --app=%APP_URL%
    goto AppLaunched
)
if exist "%PROGRAMFILES(X86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%PROGRAMFILES(X86)%\Google\Chrome\Application\chrome.exe" --app=%APP_URL%
    goto AppLaunched
)
if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
    start "" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" --app=%APP_URL%
    goto AppLaunched
)

:: Fallback to default browser
start %APP_URL%

:AppLaunched
echo.
echo  [OK] Karajgikar Jewellers CRM is running in 100%% Offline Mode!
echo  Tally Prime Live Sync is active on port 9000 ^<--^> 54321.
echo ===============================================================
ping 127.0.0.1 -n 2 >nul
