# Running Talentshire 3-Portal System

## 🎯 Overview

Talentshire now supports 3 separate portals running simultaneously:

1. **Portal 1: Admin & Test Setting** (Port 3000)
   - Create and manage tests
   - Manage MCQ & Coding questions
   - Generate tokens for candidates
   - View analytics and reports

2. **Portal 2: Candidate Exam** (Port 8080)
   - Token-based login (no password)
   - Take exams (MCQ + Coding)
   - View immediate results
   - Get detailed feedback

3. **Portal 3: Reports & Analytics** (Port 3001)
   - View overall analytics
   - Performance metrics
   - Export reports (PDF, Excel, JSON)
   - Score distribution analysis

## 🚀 Quick Start

### Prerequisites
- Docker and Docker Compose installed
- Node.js 18+ and npm
- Python 3.11+
- PostgreSQL running (via Docker)
- MongoDB running (via Docker)

### Step 1: Start Backend and Databases

```bash
cd /Users/swarang.gorhe/Documents/Talentshire-main

# Start Docker services (PostgreSQL + MongoDB)
docker-compose up -d

# Wait for databases to initialize (30 seconds)
sleep 30

# Install Python dependencies
pip install -r backend/requirements.txt

# Start FastAPI Backend (Port 8000)
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# In another terminal:
cd /Users/swarang.gorhe/Documents/Talentshire-main
```

### Step 2: Start Frontend (Single React App with Portal Routing)

The frontend is a single React/Vite application that routes to different portals based on URL paths:

```bash
cd /Users/swarang.gorhe/Documents/Talentshire-main/frontend

# Install dependencies
npm install

# Start Vite dev server (Port 5173 or 8080)
npm run dev

# The app will be available at http://localhost:5173
```

### Step 3: Access the Portals

All portals are accessible through the same Vite dev server but with different URL paths:

#### Portal 1: Admin (Port 3000 alternative or /admin path)
- **URL**: `http://localhost:5173/admin`
- **Login**: Email-based admin login
- **Features**: Test creation, token generation, analytics

#### Portal 2: Candidate (Port 8080 alternative or /candidate path)
- **URL**: `http://localhost:5173/candidate/token-login`
- **Login**: Token + Email (no password)
- **Features**: Take exams, submit answers, view results

#### Portal 3: Reports (Port 3001 alternative or /reports path)
- **URL**: `http://localhost:5173/reports/analytics`
- **Login**: Admin authentication
- **Features**: Analytics, charts, report export

#### Portal Selector
- **URL**: `http://localhost:5173`
- Shows all 3 portals with navigation cards

## 🔧 Architecture Details

### Backend (FastAPI - Port 8000)
```
/api/
  ├── auth/
  │   ├── POST /login - Admin login
  │   ├── POST /logout - Logout
  │   └── GET /me - Current user
  │
  ├── admin/
  │   ├── POST /tokens/generate - Generate candidate token
  │   ├── GET /tests/{testId}/tokens - Get test tokens
  │   └── POST /tokens/revoke - Revoke token
  │
  ├── candidate/
  │   ├── POST /token-login - Token-based login
  │   └── GET /tests - Get assigned tests
  │
  └── tests/
      ├── GET / - List all tests
      ├── POST / - Create test
      ├── GET /{id} - Get test details
      └── PUT /{id} - Update test
```

### Frontend Structure
```
frontend/src/
├── pages/
│   ├── portals/
│   │   └── PortalSelector.tsx - Portal selection landing page
│   ├── auth/
│   │   └── AdminLogin.tsx - Admin login
│   ├── admin/
│   │   ├── Dashboard.tsx - Admin dashboard
│   │   ├── TestLibrary.tsx - Manage tests
│   │   ├── TokenManagement.tsx - Generate tokens
│   │   └── Assignments.tsx - Manage assignments
│   ├── candidate/
│   │   ├── CandidateLogin.tsx - Token-based login
│   │   ├── CandidateTests.tsx - List assigned tests
│   │   ├── TestTaking.tsx - Take exam
│   │   └── TestSubmitted.tsx - Results
│   └── reports/
│       ├── Analytics.tsx - Analytics dashboard
│       └── ReportExport.tsx - Export reports
│
├── components/
│   ├── layout/
│   │   ├── AdminLayout.tsx - Admin portal layout
│   │   ├── CandidateLayout.tsx - Candidate portal layout
│   │   └── ReportsLayout.tsx - Reports portal layout
│   └── ...
│
├── AppPortals.tsx - Main portal routing
└── services/
    └── api.ts - API client with token endpoints
```

### Database Schema
```
PostgreSQL (talentshire):
├── users - User accounts (admins, candidates)
├── tests - Test configurations
├── mcq_questions - MCQ bank (270 questions)
├── coding_questions - Coding questions
├── test_assignments - Candidate→Test mappings
├── test_answers - Submitted answers
├── test_reports - Test results
└── candidate_tokens - Generated access tokens

MongoDB (talentshire):
└── coding_questions - Coding challenges (59 questions)
```

## 📝 Workflow Example

### For Admin Users
1. Login at `/admin` with email
2. Create a new test with MCQ/Coding questions
3. Go to `Token Management` page
4. Enter Test ID and Candidate Email
5. Click "Generate Token"
6. Token is copied to clipboard → Share with candidate
7. View analytics at `/reports/analytics`

### For Candidate Users
1. Receive token from admin (via email/message)
2. Go to `/candidate/token-login`
3. Enter token and email
4. Click "Login"
5. See assigned tests in `/candidate/tests`
6. Click test to start exam
7. Answer MCQ and coding questions
8. Submit exam
9. View results in `/candidate/report/{assignmentId}`

## 🔐 Security Features

- **Token-Based Access**: Candidates don't need passwords
- **Token Expiration**: Tokens valid for 24 hours by default
- **CORS Protection**: Only specific origins allowed
- **JWT Authentication**: Session tokens for authenticated requests
- **Role-Based Access**: Admin vs Candidate routes separated
- **Token Hashing**: Tokens hashed in database, not stored plaintext

## 📊 Available Data

### MCQ Questions
- **Count**: 270 questions
- **Languages**: Python, Java, SQL, JavaScript, C++, C#
- **Difficulty**: Easy, Medium, Hard
- **Format**: Multiple choice with 4 options

### Coding Questions  
- **Count**: 59 questions
- **Topics**: Arrays, Strings, Sorting, Trees, Dynamic Programming, etc.
- **Difficulty**: Easy, Medium, Hard
- **Languages**: Python, Java, C++, JavaScript

## 🧪 Testing

### Test Admin Portal
```bash
# Login
POST http://localhost:8000/api/auth/login
{
  "email": "admin@talentshire.com",
  "password": "admin123"
}

# Generate token
POST http://localhost:8000/api/admin/tokens/generate
{
  "test_id": "550e8400-e29b-41d4-a716-446655440000",
  "candidate_email": "candidate@example.com"
}
```

### Test Candidate Portal
```bash
# Login with token
POST http://localhost:8000/api/candidate/token-login
{
  "token": "generated-token-here",
  "candidate_email": "candidate@example.com"
}

# Get assigned tests
GET http://localhost:8000/api/candidate/tests
Authorization: Bearer {session-token}
```

## 🐛 Troubleshooting

### Ports Already in Use
```bash
# Kill process on specific port
lsof -i :8000  # Show process
kill -9 <PID>  # Kill process

# Or use different ports
python backend/main.py --port 8001
npm run dev -- --port 5174
```

### Database Connection Issues
```bash
# Check PostgreSQL
docker exec talentshire-postgres psql -U postgres -d talentshire -c "SELECT 1"

# Check MongoDB
docker exec talentshire-mongodb mongosh admin -u admin -p admin@123
```

### CORS Errors
- Ensure frontend is running on port 5173, 3000, 8080, or 3001
- Check `backend/main.py` CORS configuration

## 📈 Next Steps

1. **Run E2E Tests**: Test all 3 portals end-to-end
2. **Performance Testing**: Load test with multiple candidates
3. **Production Build**: Build React for production deployment
4. **Docker Deployment**: Create production docker-compose.yml
5. **CI/CD Setup**: GitHub Actions workflow for deployment

## 📞 Support

For issues or questions:
- Check the logs: `docker logs talentshire-backend`
- Review backend errors: `backend/main.py` output
- Check frontend console: Browser DevTools

---

**Happy Testing!** 🎉
