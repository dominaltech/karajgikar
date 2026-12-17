@echo off
setlocal EnableDelayedExpansion
title Auto-Start Setup - Karajgikar Jewellers CRM
color 0A

echo ===============================================================
echo   Setting up Auto-Start on Windows Boot for Karajgikar CRM
echo ===============================================================

set "APP_DIR=%~dp0"
set "APP_DIR=%APP_DIR:~0,-1%"
set "TARGET_VBS=%APP_DIR%\Start_Tally_Sync_Silent.vbs"

:: Method 1: Try PowerShell (Fastest & 100% Native on Windows 10/11)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$scPath = [System.IO.Path]::Combine($ws.SpecialFolders('Startup'), 'Karajgikar_CRM_AutoSync.lnk'); " ^
  "$sc = $ws.CreateShortcut($scPath); " ^
  "$sc.TargetPath = '%TARGET_VBS%'; " ^
  "$sc.WorkingDirectory = '%APP_DIR%'; " ^
  "$sc.Description = 'Karajgikar Jewellers CRM Silent Background Server'; " ^
  "$sc.Save();" 2>nul

if %ERRORLEVEL% EQU 0 (
    echo.
    echo  [SUCCESS] Auto-Start enabled!
    echo  The CRM ^& Tally Live Sync will now automatically start silently
    echo  in the background whenever this computer turns on.
    echo ===============================================================
    pause
    exit /b 0
)

:: Method 2: VBScript Fallback
set "VBS_TEMP=%TEMP%\create_crm_startup.vbs"
(
echo Set oWS = CreateObject("WScript.Shell"^)
echo sLink = oWS.SpecialFolders("Startup"^) ^& "\Karajgikar_CRM_AutoSync.lnk"
echo Set oLink = oWS.CreateShortcut(sLink^)
echo oLink.TargetPath = "%TARGET_VBS%"
echo oLink.WorkingDirectory = "%APP_DIR%"
echo oLink.Description = "Karajgikar Jewellers CRM Background Server"
echo oLink.Save
) > "%VBS_TEMP%"

cscript //nologo "%VBS_TEMP%"
if exist "%VBS_TEMP%" del "%VBS_TEMP%"

echo.
echo  [SUCCESS] Auto-Start enabled!
echo  The CRM ^& Tally Live Sync will now automatically start silently
echo  in the background whenever this computer turns on.
echo ===============================================================
pause
