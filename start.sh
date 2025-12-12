#!/bin/bash

# ==========================================
# TalentShire Platform Startup Script
# For macOS and Linux
# ==========================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo -e "${BLUE}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  🚀 TalentShire Platform Startup                      ║${NC}"
echo -e "${BLUE}║     Technical Assessment Platform                     ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""

# ==========================================
# Check Prerequisites
# ==========================================
echo -e "${YELLOW}📋 Checking prerequisites...${NC}"

# Check Docker
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker not found. Please install Docker Desktop.${NC}"
    echo "   Download: https://www.docker.com/products/docker-desktop"
    exit 1
fi
echo -e "${GREEN}✅ Docker installed${NC}"

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo -e "${RED}❌ Docker is not running. Please start Docker Desktop.${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Docker is running${NC}"

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python3 not found. Please install Python 3.11+${NC}"
    echo "   Download: https://www.python.org/downloads/"
    exit 1
fi
echo -e "${GREEN}✅ Python3 installed ($(python3 --version | cut -d' ' -f2))${NC}"

# Check Node.js
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ Node.js not found. Please install Node.js 18+${NC}"
    echo "   Download: https://nodejs.org/"
    exit 1
fi
echo -e "${GREEN}✅ Node.js installed ($(node --version))${NC}"

echo ""

# ==========================================
# Start Docker Containers (PostgreSQL + MongoDB)
# ==========================================
echo -e "${YELLOW}🐳 Starting Docker containers...${NC}"
docker-compose up -d

# Wait for databases to be ready
echo -e "${YELLOW}⏳ Waiting for databases to be ready...${NC}"
sleep 5

# Check PostgreSQL
if docker exec talentshire-postgres pg_isready -U postgres &> /dev/null; then
    echo -e "${GREEN}✅ PostgreSQL is ready${NC}"
else
    echo -e "${RED}❌ PostgreSQL failed to start${NC}"
    exit 1
fi

# Check MongoDB
if docker exec talentshire-mongodb mongosh --eval "db.runCommand('ping').ok" --quiet &> /dev/null; then
    echo -e "${GREEN}✅ MongoDB is ready${NC}"
else
    echo -e "${RED}❌ MongoDB failed to start${NC}"
    exit 1
fi

echo ""

# ==========================================
# Setup Backend (Python)
# ==========================================
echo -e "${YELLOW}🐍 Setting up Backend...${NC}"

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "   Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "   Installing dependencies..."
pip install -q -r backend/requirements.txt

# Kill any existing backend process
pkill -f "uvicorn backend.main:app" 2>/dev/null || true
sleep 1

# Start backend
echo "   Starting FastAPI backend..."
nohup python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload > backend.log 2>&1 &
BACKEND_PID=$!
echo -e "${GREEN}✅ Backend started (PID: $BACKEND_PID)${NC}"

echo ""

# ==========================================
# Setup Frontend (React + Vite)
# ==========================================
echo -e "${YELLOW}⚛️  Setting up Frontend...${NC}"

cd frontend

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "   Installing npm packages..."
    npm install
fi

# Kill any existing frontend process
pkill -f "vite" 2>/dev/null || true
sleep 1

# Start frontend
echo "   Starting Vite dev server..."
nohup npm run dev > ../frontend.log 2>&1 &
FRONTEND_PID=$!
echo -e "${GREEN}✅ Frontend started (PID: $FRONTEND_PID)${NC}"

cd ..

echo ""

# ==========================================
# Wait and Verify Services
# ==========================================
echo -e "${YELLOW}⏳ Waiting for services to start...${NC}"
sleep 8

# Test backend
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Backend is responding at http://localhost:8000${NC}"
else
    echo -e "${RED}❌ Backend not responding. Check backend.log for errors.${NC}"
fi

# Test frontend
if curl -s http://localhost:8080 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Frontend is responding at http://localhost:8080${NC}"
else
    echo -e "${RED}❌ Frontend not responding. Check frontend.log for errors.${NC}"
fi

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  🎉 TalentShire Platform is READY!                    ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  ${BLUE}🌐 Access URLs:${NC}"
echo "     Main App:        http://localhost:8080"
echo "     Admin Portal:    http://localhost:8080/admin"
echo "     Candidate Portal: http://localhost:8080/candidate"
echo "     Backend API:     http://localhost:8000/api"
echo "     API Docs:        http://localhost:8000/docs"
echo ""
echo -e "  ${BLUE}🔐 Login Credentials:${NC}"
echo "     Admin:     admin@talentshire.com / admin123"
echo "     Candidate: Use token from admin portal"
echo ""
echo -e "  ${BLUE}📊 Databases:${NC}"
echo "     PostgreSQL: localhost:5432 (postgres / admin@123)"
echo "     MongoDB:    localhost:27017 (admin / admin@123)"
echo ""
echo -e "  ${BLUE}🛑 To stop all services:${NC}"
echo "     ./stop.sh"
echo ""
echo "  Process IDs saved to: .pids"
echo "$BACKEND_PID" > .pids
echo "$FRONTEND_PID" >> .pids
