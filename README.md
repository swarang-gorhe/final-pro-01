# 🎯 TalentShire - Technical Assessment Platform

A full-stack hiring assessment platform for conducting technical interviews with MCQ and coding questions.

![Platform](https://img.shields.io/badge/Platform-Web-blue)
![Backend](https://img.shields.io/badge/Backend-FastAPI-green)
![Frontend](https://img.shields.io/badge/Frontend-React-blue)
![Database](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20MongoDB-orange)

---

## 📋 Table of Contents

1. [Features](#-features)
2. [Prerequisites](#-prerequisites)
3. [Quick Start (One Command!)](#-quick-start-one-command)
4. [Step-by-Step Setup Guide](#-step-by-step-setup-guide)
5. [Accessing the Platform](#-accessing-the-platform)
6. [Login Credentials](#-login-credentials)
7. [Project Structure](#-project-structure)
8. [API Documentation](#-api-documentation)
9. [Troubleshooting](#-troubleshooting)
10. [Stopping the Platform](#-stopping-the-platform)

---

## ✨ Features

- **Admin Portal**: Create tests, add questions, assign to candidates, view reports
- **Candidate Portal**: Take tests with MCQ and coding questions
- **Real-time Code Execution**: Run Python/JavaScript code with test cases
- **PDF Report Generation**: Download detailed candidate performance reports
- **269 MCQ Questions**: Pre-loaded Python, SQL, and general programming questions
- **59 Coding Challenges**: Various difficulty levels from Easy to Hard

---

## 📦 Prerequisites

Before you begin, make sure you have these installed on your computer:

### 1. Docker Desktop (Required)
- **What it is**: Software to run databases in containers
- **Download**: https://www.docker.com/products/docker-desktop
- **Installation**:
  - Download for your OS (Windows/Mac)
  - Double-click the installer
  - Follow the installation wizard
  - **Important**: After installation, open Docker Desktop and make sure it's running (you'll see a whale icon in your system tray)

### 2. Python 3.11+ (Required)
- **What it is**: Programming language for the backend
- **Download**: https://www.python.org/downloads/
- **Installation**:
  - Download Python 3.11 or newer
  - **Windows**: Check "Add Python to PATH" during installation
  - **Mac**: Use the installer package

### 3. Node.js 18+ (Required)
- **What it is**: JavaScript runtime for the frontend
- **Download**: https://nodejs.org/
- **Installation**:
  - Download the LTS version
  - Run the installer
  - Follow the wizard

### ✅ Verify Installation (Optional)
Open a terminal (Command Prompt on Windows, Terminal on Mac) and run:
```bash
docker --version    # Should show Docker version
python --version    # Should show Python 3.11+
node --version      # Should show v18+
npm --version       # Should show npm version
```

---

## 🚀 Quick Start (One Command!)

### On Mac/Linux:
```bash
# 1. Open Terminal
# 2. Navigate to the project folder
cd /path/to/Talentshire-main

# 3. Run the start script
./start.sh
```

### On Windows:
```batch
# 1. Open Command Prompt or PowerShell
# 2. Navigate to the project folder
cd C:\path\to\Talentshire-main

# 3. Double-click start.bat OR run:
start.bat
```

**That's it!** The script will:
- ✅ Check prerequisites
- ✅ Start databases (PostgreSQL & MongoDB)
- ✅ Install backend dependencies
- ✅ Install frontend dependencies
- ✅ Start the application

Wait about 30 seconds, then open: **http://localhost:8080**

---

## 📖 Step-by-Step Setup Guide

If the quick start doesn't work, follow these detailed steps:

### Step 1: Download and Extract the Project

1. Download the project ZIP file from GitHub
2. Extract it to a folder (e.g., `Documents/Talentshire-main`)
3. Remember this location!

### Step 2: Open Docker Desktop

1. Find Docker Desktop in your applications
2. Open it and wait for it to fully start
3. You'll see a whale icon in your system tray/menu bar when it's ready

### Step 3: Open Terminal/Command Prompt

**On Mac:**
1. Press `Cmd + Space`
2. Type "Terminal"
3. Press Enter

**On Windows:**
1. Press `Windows + R`
2. Type "cmd"
3. Press Enter

### Step 4: Navigate to the Project

```bash
# Mac example
cd ~/Documents/Talentshire-main

# Windows example
cd C:\Users\YourName\Documents\Talentshire-main
```

### Step 5: Start Databases

```bash
docker-compose up -d
```

Wait 10 seconds for databases to start.

### Step 6: Setup Database Data (First Time Only)

```bash
# Mac/Linux
./setup-database.sh

# Windows
setup-database.bat
```

### Step 7: Start Backend

```bash
# Create virtual environment (first time only)
python3 -m venv venv      # Mac/Linux
python -m venv venv       # Windows

# Activate virtual environment
source venv/bin/activate  # Mac/Linux
venv\Scripts\activate     # Windows

# Install dependencies
pip install -r backend/requirements.txt

# Start the server
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

### Step 8: Start Frontend (New Terminal Window)

```bash
cd frontend
npm install
npm run dev
```

### Step 9: Open the Application

Open your web browser and go to: **http://localhost:8080**

---

## 🌐 Accessing the Platform

| Portal | URL | Description |
|--------|-----|-------------|
| Main Page | http://localhost:8080 | Landing page |
| Admin Portal | http://localhost:8080/admin | Create tests, view reports |
| Candidate Portal | http://localhost:8080/candidate | Take assigned tests |
| API Documentation | http://localhost:8000/docs | Backend API reference |

---

## 🔐 Login Credentials

### Admin Login
- **Email**: `admin@talentshire.com`
- **Password**: `admin123`

### Candidate Login
Candidates use a **token** provided by the admin:
1. Admin creates a test
2. Admin assigns candidate to test
3. System generates a unique token
4. Candidate uses this token to login

---

## 📁 Project Structure

```
Talentshire-main/
├── backend/              # Python FastAPI backend
│   ├── main.py           # Main API server
│   ├── requirements.txt  # Python dependencies
│   └── token_manager.py  # Token authentication
├── frontend/             # React frontend
│   ├── src/              # Source code
│   ├── package.json      # Node dependencies
│   └── vite.config.ts    # Build configuration
├── database/             # Database exports
│   ├── schema.sql        # PostgreSQL schema
│   ├── mcq_questions.csv # MCQ question bank
│   └── coding_questions.json # Coding challenges
├── mukesh/               # Filter service
│   └── filterservice.py  # Question filtering API
├── shared/               # Shared models
├── docker-compose.yml    # Database containers
├── start.sh              # Mac/Linux startup script
├── start.bat             # Windows startup script
├── stop.sh               # Mac/Linux stop script
├── stop.bat              # Windows stop script
└── setup-database.sh/bat # Database initialization
```

---

## 📊 API Documentation

### Key Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/login` | POST | Admin login |
| `/api/auth/token-login` | POST | Candidate token login |
| `/api/tests` | GET/POST | List/Create tests |
| `/api/tests/{id}/assign` | POST | Assign candidate |
| `/api/candidates/{id}/test` | GET | Get test for candidate |
| `/api/answers/submit` | POST | Submit test answers |
| `/api/reports/{id}` | GET | Get candidate report |
| `/api/reports/{id}/pdf` | GET | Download PDF report |
| `/api/execute-code` | POST | Run code |

Full API documentation: http://localhost:8000/docs

---

## 🔧 Troubleshooting

### "Docker is not running"
- Open Docker Desktop application
- Wait for it to fully start (whale icon appears)
- Try again

### "Port already in use"
```bash
# Find and kill process on port 8000 (backend)
lsof -i :8000 | grep LISTEN | awk '{print $2}' | xargs kill -9

# Find and kill process on port 8080 (frontend)
lsof -i :8080 | grep LISTEN | awk '{print $2}' | xargs kill -9
```

### "Database connection failed"
```bash
# Restart Docker containers
docker-compose down
docker-compose up -d
```

### "Module not found" (Python)
```bash
# Make sure virtual environment is activated
source venv/bin/activate  # Mac/Linux
venv\Scripts\activate     # Windows

# Reinstall dependencies
pip install -r backend/requirements.txt
```

### "npm install fails"
```bash
# Clear npm cache and retry
cd frontend
rm -rf node_modules
npm cache clean --force
npm install
```

### Backend crashes on Windows
Make sure Python is in your PATH:
1. Open System Properties > Environment Variables
2. Add Python installation folder to PATH

---

## 🛑 Stopping the Platform

### Quick Stop

```bash
# Mac/Linux
./stop.sh

# Windows
stop.bat
```

### Manual Stop

```bash
# Stop backend and frontend
pkill -f uvicorn    # Mac/Linux
pkill -f vite       # Mac/Linux

# Stop Docker containers (optional)
docker-compose down
```

### Complete Cleanup

```bash
# Remove all data and start fresh
docker-compose down -v
rm -rf venv node_modules
```

---

## 📞 Support

If you encounter issues:
1. Check the troubleshooting section above
2. Look at log files: `backend.log`, `frontend.log`
3. Check Docker container logs: `docker-compose logs`

---

## 🏗️ Built With

- **Backend**: FastAPI (Python)
- **Frontend**: React + Vite + TypeScript
- **Database**: PostgreSQL (MCQs, Users) + MongoDB (Coding Questions)
- **Styling**: TailwindCSS + shadcn/ui
- **Authentication**: JWT Tokens

---

Made with ❤️ by TalentShire Team
