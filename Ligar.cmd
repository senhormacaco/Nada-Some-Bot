@echo off
chcp 65001 >nul
title Nada Some - ligar
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\windows.ps1" ligar
echo.
pause
