@echo off
REM ==========================================
REM TalentShire Platform Startup Script
REM For Windows
REM ==========================================

setlocal enabledelayedexpansion

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║  🚀 TalentShire Platform Startup                      ║
echo ║     Technical Assessment Platform                     ║
echo ╚═══════════════════════════════════════════════════════╝
echo.

REM Get script directory
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM ==========================================
REM Check Prerequisites
REM ==========================================
echo 📋 Checking prerequisites...

REM Check Docker
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker not found. Please install Docker Desktop.
    echo    Download: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)
echo ✅ Docker installed

REM Check if Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not running. Please start Docker Desktop.
    pause
    exit /b 1
)
echo ✅ Docker is running

REM Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python not found. Please install Python 3.11+
    echo    Download: https://www.python.org/downloads/
    pause
    exit /b 1
)
for /f "tokens=2" %%i in ('python --version 2^>^&1') do set PYVER=%%i
echo ✅ Python installed (%PYVER%)

REM Check Node.js
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js not found. Please install Node.js 18+
    echo    Download: https://nodejs.org/
    pause
    exit /b 1
)
for /f %%i in ('node --version') do set NODEVER=%%i
echo ✅ Node.js installed (%NODEVER%)

echo.

REM ==========================================
REM Start Docker Containers
REM ==========================================
echo 🐳 Starting Docker containers...
docker-compose up -d

echo ⏳ Waiting for databases to be ready...
timeout /t 5 /nobreak >nul

REM Check PostgreSQL
docker exec talentshire-postgres pg_isready -U postgres >nul 2>&1
if errorlevel 1 (
    echo ❌ PostgreSQL failed to start
    pause
    exit /b 1
)
echo ✅ PostgreSQL is ready

REM Check MongoDB (simplified check)
docker ps | findstr talentshire-mongodb >nul 2>&1
if errorlevel 1 (
    echo ❌ MongoDB failed to start
    pause
    exit /b 1
)
echo ✅ MongoDB is ready

echo.

REM ==========================================
REM Setup Backend (Python)
REM ==========================================
echo 🐍 Setting up Backend...

REM Create virtual environment if it doesn't exist
if not exist "venv" (
    echo    Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Install dependencies
echo    Installing dependencies...
pip install -q -r backend\requirements.txt

REM Start backend in new window
echo    Starting FastAPI backend...
start "TalentShire Backend" /min cmd /c "cd /d %SCRIPT_DIR% && venv\Scripts\activate.bat && python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
echo ✅ Backend started

echo.

REM ==========================================
REM Setup Frontend (React + Vite)
REM ==========================================
echo ⚛️  Setting up Frontend...

cd frontend

REM Install dependencies if needed
if not exist "node_modules" (
    echo    Installing npm packages...
    call npm install
)

REM Start frontend in new window
echo    Starting Vite dev server...
start "TalentShire Frontend" /min cmd /c "cd /d %SCRIPT_DIR%\frontend && npm run dev"
echo ✅ Frontend started

cd ..

echo.

REM ==========================================
REM Wait and Verify
REM ==========================================
echo ⏳ Waiting for services to start...
timeout /t 10 /nobreak >nul

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║  🎉 TalentShire Platform is READY!                    ║
echo ╚═══════════════════════════════════════════════════════╝
echo.
echo   🌐 Access URLs:
echo      Main App:         http://localhost:8080
echo      Admin Portal:     http://localhost:8080/admin
echo      Candidate Portal: http://localhost:8080/candidate
echo      Backend API:      http://localhost:8000/api
echo      API Docs:         http://localhost:8000/docs
echo.
echo   🔐 Login Credentials:
echo      Admin:     admin@talentshire.com / admin123
echo      Candidate: Use token from admin portal
echo.
echo   📊 Databases:
echo      PostgreSQL: localhost:5432 (postgres / admin@123)
echo      MongoDB:    localhost:27017 (admin / admin@123)
echo.
echo   🛑 To stop all services:
echo      stop.bat
echo.
echo Press any key to close this window...
pause >nul
