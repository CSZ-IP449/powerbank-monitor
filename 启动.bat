@echo off
title ChargingCabinet
echo.
echo ================================================
echo   Charging Cabinet Monitoring System
echo ================================================
echo.
echo   Starting...
echo.

rem 检查两种可能的位置
if exist "%~dp0app\app.exe" goto :found
if exist "%~dp0dist\app\app.exe" goto :found_dist

echo ERROR: app.exe not found!
echo.
echo Please make sure the folder structure is:
echo   [Current Folder]\
echo     app\
echo       app.exe
echo.
pause
exit /b 1

:found
cd /d "%~dp0app"
goto :run

:found_dist
cd /d "%~dp0dist\app"

:run
start "" "app.exe"
echo   Application started. Browser will open automatically.
echo.
echo   To stop: close the console window that appeared.
echo.
timeout /t 3 >nul
