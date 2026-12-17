@echo off
setlocal EnableDelayedExpansion
title Setup Desktop Shortcut - Karajgikar Jewellers CRM
color 0A

echo ===============================================================
echo   Creating Windows Desktop Shortcut for Karajgikar Jewellers CRM
echo ===============================================================

set "APP_DIR=%~dp0"
set "APP_DIR=%APP_DIR:~0,-1%"
set "TARGET_BAT=%APP_DIR%\Start_Karajgikar_CRM.bat"
set "ICON_FILE=%APP_DIR%\public\favicon.ico"

:: Method 1: Try PowerShell (Fastest & 100% Native on Windows 10/11)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$scPath = [System.IO.Path]::Combine($ws.SpecialFolders('Desktop'), 'Karajgikar Jewellers CRM.lnk'); " ^
  "$sc = $ws.CreateShortcut($scPath); " ^
  "$sc.TargetPath = '%TARGET_BAT%'; " ^
  "$sc.WorkingDirectory = '%APP_DIR%'; " ^
  "$sc.Description = 'Karajgikar Jewellers CRM - VIP Jewelry Management'; " ^
  "if (Test-Path '%ICON_FILE%') { $sc.IconLocation = '%ICON_FILE%'; } " ^
  "$sc.Save();" 2>nul

if %ERRORLEVEL% EQU 0 (
    echo.
    echo  [SUCCESS] Desktop Shortcut created successfully on your Windows Desktop!
    echo  Icon Name: "Karajgikar Jewellers CRM"
    echo ===============================================================
    pause
    exit /b 0
)

:: Method 2: VBScript Fallback for older systems
set "VBS_TEMP=%TEMP%\create_crm_sc.vbs"
(
echo Set oWS = CreateObject("WScript.Shell"^)
echo sLink = oWS.SpecialFolders("Desktop"^) ^& "\Karajgikar Jewellers CRM.lnk"
echo Set oLink = oWS.CreateShortcut(sLink^)
echo oLink.TargetPath = "%TARGET_BAT%"
echo oLink.WorkingDirectory = "%APP_DIR%"
echo oLink.Description = "Karajgikar Jewellers CRM"
echo If CreateObject("Scripting.FileSystemObject"^).FileExists("%ICON_FILE%"^) Then
echo   oLink.IconLocation = "%ICON_FILE%"
echo End If
echo oLink.Save
) > "%VBS_TEMP%"

cscript //nologo "%VBS_TEMP%"
if exist "%VBS_TEMP%" del "%VBS_TEMP%"

echo.
echo  [SUCCESS] Desktop Shortcut created successfully on your Windows Desktop!
echo  Icon Name: "Karajgikar Jewellers CRM"
echo ===============================================================
pause
