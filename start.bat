@echo off
chcp 65001 >nul 2>&1
title Research Manager

echo ========================================
echo   Research Manager - Starting...
echo ========================================
echo(

:: Check Docker
docker --version >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Docker found
    echo(
    echo Starting Docker Compose...
    docker compose up --build -d
    echo(
    echo ========================================
    echo   Services started!
    echo   Frontend: http://localhost:3000
    echo   Backend:  http://localhost:8000
    echo   API Docs: http://localhost:8000/docs
    echo ========================================
    echo(
    echo Press any key to view logs...
    pause >nul
    docker compose logs -f
    goto :end
)

echo [!] Docker not found, using local mode
echo(

:: Check Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [X] Python not found. Please install Python 3.10+
    echo     https://www.python.org/downloads/
    pause
    goto :end
)

:: Check Node
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [X] Node.js not found. Please install Node.js 18+
    echo     https://nodejs.org/
    pause
    goto :end
)

echo [OK] Python and Node.js found
echo(

:: Backend deps
echo [1/4] Installing backend dependencies...
cd /d "%~dp0backend"
if not exist "venv" (
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt -q
where uvicorn >nul 2>&1
if %errorlevel% neq 0 (
    echo [!] uvicorn not found after install, retrying...
    pip install uvicorn fastapi -q
)
echo [OK] Backend dependencies installed

:: Start backend
echo [2/4] Starting backend...
start "Research-Backend" cmd /k "cd /d %~dp0backend && call %~dp0backend\venv\Scripts\activate.bat && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

:: Frontend deps
echo [3/4] Installing frontend dependencies...
cd /d "%~dp0frontend"
if not exist "node_modules" (
    call npm install
)
echo [OK] Frontend dependencies installed

:: Start frontend
echo [4/4] Starting frontend...
start "Research-Frontend" cmd /k "cd /d %~dp0frontend && npx.cmd vite --port 3000"

echo(
echo ========================================
echo   Services started!
echo   Frontend: http://localhost:3000
echo   Backend:  http://localhost:8000
echo   API Docs: http://localhost:8000/docs
echo ========================================
echo(
echo Close the terminal windows to stop services

timeout /t 5 >nul
start "" "http://localhost:3000"

:end
pause
