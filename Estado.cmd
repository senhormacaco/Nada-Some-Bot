@echo off
chcp 65001 >nul
title Nada Some - estado
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\windows.ps1" estado
echo.
pause
