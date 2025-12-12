#!/bin/bash

# ==========================================
# TalentShire Platform Stop Script
# For macOS and Linux
# ==========================================

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo -e "${YELLOW}🛑 Stopping TalentShire Platform...${NC}"
echo ""

# Kill backend
pkill -f "uvicorn backend.main:app" 2>/dev/null && echo -e "${GREEN}✅ Backend stopped${NC}" || echo "   Backend was not running"

# Kill frontend
pkill -f "vite" 2>/dev/null && echo -e "${GREEN}✅ Frontend stopped${NC}" || echo "   Frontend was not running"

# Stop Docker containers (optional - uncomment to also stop databases)
# echo ""
# echo -e "${YELLOW}🐳 Stopping Docker containers...${NC}"
# docker-compose down

echo ""
echo -e "${GREEN}✅ All services stopped${NC}"
echo ""
echo "Note: Docker containers (databases) are still running."
echo "To stop them: docker-compose down"
echo ""
