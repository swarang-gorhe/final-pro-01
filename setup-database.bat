@echo off
REM ==========================================
REM TalentShire Database Setup Script
REM For Windows
REM ==========================================

setlocal enabledelayedexpansion

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║  🗄️  TalentShire Database Setup                        ║
echo ╚═══════════════════════════════════════════════════════╝
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM Check Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not running. Please start Docker Desktop.
    pause
    exit /b 1
)

REM Start containers
echo 🐳 Ensuring Docker containers are running...
docker-compose up -d
timeout /t 5 /nobreak >nul

REM ==========================================
REM PostgreSQL Setup
REM ==========================================
echo.
echo 📦 Setting up PostgreSQL...

REM Import schema
if exist "database\schema.sql" (
    echo    Importing schema...
    docker exec -i talentshire-postgres psql -U postgres -d talentshire < database\schema.sql 2>nul
    echo ✅ PostgreSQL schema imported
)

REM Import MCQ questions
if exist "database\mcq_questions.csv" (
    echo    Loading MCQ questions...
    docker cp database\mcq_questions.csv talentshire-postgres:/tmp/mcq_questions.csv
    docker exec talentshire-postgres psql -U postgres -d talentshire -c "\COPY mcq_questions FROM '/tmp/mcq_questions.csv' WITH CSV HEADER" 2>nul
    echo ✅ MCQ questions loaded
)

REM ==========================================
REM MongoDB Setup
REM ==========================================
echo.
echo 📦 Setting up MongoDB...

REM Import coding questions
if exist "database\coding_questions.json" (
    echo    Loading coding questions...
    docker cp database\coding_questions.json talentshire-mongodb:/tmp/coding_questions.json
    docker exec talentshire-mongodb mongoimport --uri="mongodb://admin:admin%%40123@localhost:27017/talentshire?authSource=admin" --collection=coding_questions --file=/tmp/coding_questions.json --drop 2>nul
    echo ✅ Coding questions loaded
)

echo.
echo ╔═══════════════════════════════════════════════════════╗
echo ║  ✅ Database Setup Complete!                          ║
echo ╚═══════════════════════════════════════════════════════╝
echo.
echo   PostgreSQL: localhost:5432
echo      Database: talentshire
echo      Username: postgres / admin@123
echo.
echo   MongoDB: localhost:27017
echo      Database: talentshire
echo      Username: admin / admin@123
echo.
pause
