@echo off
chcp 65001 >nul
title Python Bridge 串口桥接服务
cd /d "%~dp0"
echo ==================================================
echo  充电柜监控系统 - Python 串口桥接服务
echo ==================================================
echo.
echo  正在启动服务...
echo  服务地址: http://localhost:5000
echo.
echo  按 Ctrl+C 停止服务
echo ==================================================
echo.

py serial_bridge.py

pause
