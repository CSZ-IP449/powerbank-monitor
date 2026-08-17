@echo off
title Build Script
echo.
echo ================================================
echo   Charging Cabinet - Build Script
echo ================================================
echo.

cd /d %~dp0

echo [1/3] Building frontend...
call npm run build
if errorlevel 1 (
    echo Frontend build failed!
    pause
    exit /b 1
)
echo Frontend build done

echo.
echo [2/3] Cleaning old build...
if exist "dist\app" rmdir /s /q "dist\app"
echo Cleaned

echo.
echo [3/3] PyInstaller packaging...
pyinstaller --noconfirm --onedir --console --name "app" --add-data "dist;dist" --add-data "hdlc_protocol.py;." --collect-all flask --collect-all flask_cors --collect-all serial serial_bridge.py
if errorlevel 1 (
    echo Packaging failed!
    pause
    exit /b 1
)
echo Packaging done

echo.
echo ================================================
echo   Build complete!
echo   Output: dist\app\
echo ================================================
echo.
pause
