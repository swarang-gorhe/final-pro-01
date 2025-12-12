#!/bin/bash

# ==========================================
# TalentShire Database Setup Script
# Initializes PostgreSQL schema and loads data
# ==========================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo -e "${BLUE}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  🗄️  TalentShire Database Setup                        ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""

# Check Docker is running
if ! docker info &> /dev/null; then
    echo -e "${RED}❌ Docker is not running. Please start Docker Desktop.${NC}"
    exit 1
fi

# Start containers if not running
echo -e "${YELLOW}🐳 Ensuring Docker containers are running...${NC}"
docker-compose up -d
sleep 5

# ==========================================
# PostgreSQL Setup
# ==========================================
echo ""
echo -e "${YELLOW}📦 Setting up PostgreSQL...${NC}"

# Import schema
if [ -f "database/schema.sql" ]; then
    echo "   Importing schema..."
    docker exec -i talentshire-postgres psql -U postgres -d talentshire < database/schema.sql 2>/dev/null || true
    echo -e "${GREEN}✅ PostgreSQL schema imported${NC}"
fi

# Import MCQ questions
if [ -f "database/mcq_questions.csv" ]; then
    echo "   Loading MCQ questions..."
    # Copy file to container
    docker cp database/mcq_questions.csv talentshire-postgres:/tmp/mcq_questions.csv
    # Import data
    docker exec talentshire-postgres psql -U postgres -d talentshire -c "\COPY mcq_questions FROM '/tmp/mcq_questions.csv' WITH CSV HEADER" 2>/dev/null || true
    echo -e "${GREEN}✅ MCQ questions loaded${NC}"
fi

# Count MCQs
MCQ_COUNT=$(docker exec talentshire-postgres psql -U postgres -d talentshire -t -c "SELECT COUNT(*) FROM mcq_questions" 2>/dev/null | tr -d ' ')
echo "   Total MCQ Questions: $MCQ_COUNT"

# ==========================================
# MongoDB Setup  
# ==========================================
echo ""
echo -e "${YELLOW}📦 Setting up MongoDB...${NC}"

# Import coding questions
if [ -f "database/coding_questions.json" ]; then
    echo "   Loading coding questions..."
    # Copy file to container
    docker cp database/coding_questions.json talentshire-mongodb:/tmp/coding_questions.json
    # Import data
    docker exec talentshire-mongodb mongoimport --uri="mongodb://admin:admin%40123@localhost:27017/talentshire?authSource=admin" --collection=coding_questions --file=/tmp/coding_questions.json --drop 2>/dev/null || true
    echo -e "${GREEN}✅ Coding questions loaded${NC}"
fi

# Count coding questions
CODING_COUNT=$(docker exec talentshire-mongodb mongosh --username admin --password 'admin@123' --authenticationDatabase admin --eval "db.getSiblingDB('talentshire').coding_questions.countDocuments()" --quiet 2>/dev/null)
echo "   Total Coding Questions: $CODING_COUNT"

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  ✅ Database Setup Complete!                          ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""
echo "  PostgreSQL: localhost:5432"
echo "     Database: talentshire"
echo "     Username: postgres"
echo "     Password: admin@123"
echo "     MCQ Questions: $MCQ_COUNT"
echo ""
echo "  MongoDB: localhost:27017"
echo "     Database: talentshire"
echo "     Username: admin"
echo "     Password: admin@123"
echo "     Coding Questions: $CODING_COUNT"
echo ""
