' =========================================================================
' KARAJGIKAR JEWELLERS - SILENT WINDOWS BACKGROUND LAUNCHER (.vbs)
' Starts the CRM Web Server & Tally Sync Agent silently with NO black command window.
' =========================================================================

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Dim currentDir
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)

' Ensure Node.js is in PATH
Dim procEnv
Set procEnv = WshShell.Environment("PROCESS")
Dim currentPath
currentPath = procEnv("PATH")
procEnv("PATH") = currentPath & ";C:\Program Files\nodejs;C:\Program Files (x86)\nodejs;%LOCALAPPDATA%\Programs\nodejs"

' Set working directory and run node server.js detached (0 = hidden, False = async)
WshShell.CurrentDirectory = currentDir
WshShell.Run "cmd /c node server.js", 0, False
