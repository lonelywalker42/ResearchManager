@echo off
chcp 65001 >nul 2>&1
echo 正在停止所有服务...

:: 停止 Docker Compose
docker compose down 2>nul

:: 停止本地进程
taskkill /FI "WINDOWTITLE eq 科研管理-后端*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq 科研管理-前端*" /F >nul 2>&1

echo [✓] 所有服务已停止
pause
