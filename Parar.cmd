@echo off
chcp 65001 >nul
title Nada Some - parar
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\windows.ps1" parar
echo.
pause
