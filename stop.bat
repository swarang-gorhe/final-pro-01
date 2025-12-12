@echo off
REM ==========================================
REM TalentShire Platform Stop Script
REM For Windows
REM ==========================================

echo.
echo 🛑 Stopping TalentShire Platform...
echo.

REM Kill backend (uvicorn)
taskkill /f /im python.exe /fi "WINDOWTITLE eq TalentShire Backend*" >nul 2>&1
echo ✅ Backend stopped

REM Kill frontend (npm/node)
taskkill /f /im node.exe /fi "WINDOWTITLE eq TalentShire Frontend*" >nul 2>&1
echo ✅ Frontend stopped

echo.
echo ✅ All services stopped
echo.
echo Note: Docker containers (databases) are still running.
echo To stop them: docker-compose down
echo.
pause
