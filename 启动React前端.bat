@echo off
chcp 65001 >nul
title React 前端开发服务器
cd /d "%~dp0"
echo ==================================================
echo  充电柜监控系统 - React 前端
echo ==================================================
echo.
echo  正在启动前端...
echo  前端地址: http://localhost:5173
echo.
echo  按 Ctrl+C 停止服务
echo ==================================================
echo.

npm run dev

pause
