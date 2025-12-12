# 🗺️ TalentShire Routing Documentation

This document explains how routing works in the TalentShire platform, covering both frontend (React) and backend (FastAPI) routes.

---

## 📑 Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Frontend Routes](#frontend-routes)
3. [Backend API Routes](#backend-api-routes)
4. [Authentication Flow](#authentication-flow)
5. [Route Protection](#route-protection)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER BROWSER                             │
│                      http://localhost:8080                      │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    FRONTEND (React + Vite)                      │
│                         Port: 8080                              │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   React Router v6                        │    │
│  │  /              → Index (Landing Page)                   │    │
│  │  /login         → Admin Login                            │    │
│  │  /admin/*       → Admin Portal (Protected)               │    │
│  │  /candidate/*   → Candidate Portal (Protected)           │    │
│  └─────────────────────────────────────────────────────────┘    │
└──────────────────────────────┬──────────────────────────────────┘
                               │ API Calls (/api/*)
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (FastAPI)                            │
│                         Port: 8000                              │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  /api/auth/*      → Authentication                       │    │
│  │  /api/tests/*     → Test Management                      │    │
│  │  /api/questions/* → Question Bank                        │    │
│  │  /api/answers/*   → Answer Submission                    │    │
│  │  /api/reports/*   → Report Generation                    │    │
│  │  /api/candidates/*→ Candidate Management                 │    │
│  └─────────────────────────────────────────────────────────┘    │
└──────────────────────────────┬──────────────────────────────────┘
                               │
              ┌────────────────┴────────────────┐
              ▼                                 ▼
┌─────────────────────────┐       ┌─────────────────────────┐
│   PostgreSQL (5432)     │       │    MongoDB (27017)      │
│   - Users               │       │    - Coding Questions   │
│   - Tests               │       │                         │
│   - MCQ Questions       │       │                         │
│   - Answers             │       │                         │
│   - Reports             │       │                         │
└─────────────────────────┘       └─────────────────────────┘
```

---

## 🎨 Frontend Routes

The frontend uses **React Router v6** for client-side routing.

### Public Routes (No Login Required)

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Index.tsx` | Landing page with login options |
| `/login` | `Login.tsx` | Admin login form |
| `/candidate/login` | `CandidateLogin.tsx` | Candidate token login |

### Admin Portal Routes (Requires Admin Login)

| Route | Component | Description |
|-------|-----------|-------------|
| `/admin` | `AdminDashboard.tsx` | Admin home dashboard |
| `/admin/tests` | `Tests.tsx` | List all tests |
| `/admin/tests/create` | `TestCreate.tsx` | Create new test |
| `/admin/tests/:id` | `TestDetail.tsx` | View/edit single test |
| `/admin/tests/:id/assign` | `TestAssign.tsx` | Assign candidates to test |
| `/admin/questions` | `Questions.tsx` | Question bank management |
| `/admin/questions/mcq` | `McqQuestions.tsx` | MCQ question list |
| `/admin/questions/coding` | `CodingQuestions.tsx` | Coding question list |
| `/admin/candidates` | `Candidates.tsx` | All candidates list |
| `/admin/reports` | `Reports.tsx` | View all reports |
| `/admin/reports/:id` | `ReportDetail.tsx` | Single candidate report |

### Candidate Portal Routes (Requires Token Login)

| Route | Component | Description |
|-------|-----------|-------------|
| `/candidate` | `CandidateDashboard.tsx` | Candidate home |
| `/candidate/test` | `CandidateTest.tsx` | Active test interface |
| `/candidate/test/rules` | `RulesPage.tsx` | Test rules before starting |
| `/candidate/test/mcq` | `McqTest.tsx` | MCQ section |
| `/candidate/test/coding` | `CodingTest.tsx` | Coding section |
| `/candidate/test/review` | `TestReview.tsx` | Review answers before submit |
| `/candidate/test/complete` | `TestComplete.tsx` | Submission confirmation |

### Route Configuration

Located in: `frontend/src/App.tsx`

```typescript
// Simplified route structure
<Routes>
  {/* Public */}
  <Route path="/" element={<Index />} />
  <Route path="/login" element={<Login />} />
  <Route path="/candidate/login" element={<CandidateLogin />} />
  
  {/* Admin Portal - Protected */}
  <Route path="/admin" element={<AdminLayout />}>
    <Route index element={<AdminDashboard />} />
    <Route path="tests" element={<Tests />} />
    <Route path="tests/create" element={<TestCreate />} />
    <Route path="tests/:id" element={<TestDetail />} />
    {/* ... more admin routes */}
  </Route>
  
  {/* Candidate Portal - Protected */}
  <Route path="/candidate" element={<CandidateLayout />}>
    <Route index element={<CandidateDashboard />} />
    <Route path="test" element={<CandidateTest />} />
    {/* ... more candidate routes */}
  </Route>
  
  {/* 404 */}
  <Route path="*" element={<NotFound />} />
</Routes>
```

---

## 🔌 Backend API Routes

The backend uses **FastAPI** with route grouping via APIRouter.

### Base URL
```
http://localhost:8000/api
```

### Authentication Routes (`/api/auth`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/login` | Admin login | No |
| POST | `/api/auth/token-login` | Candidate token login | No |
| POST | `/api/auth/logout` | Logout | Yes |
| GET | `/api/auth/me` | Get current user | Yes |

**Request/Response Examples:**

```bash
# Admin Login
POST /api/auth/login
{
  "email": "admin@talentshire.com",
  "password": "admin123"
}
# Response: { "token": "jwt...", "user": {...} }

# Candidate Token Login
POST /api/auth/token-login
{
  "token": "ABC123"
}
# Response: { "candidate": {...}, "test": {...} }
```

### Test Management Routes (`/api/tests`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/tests` | List all tests | Admin |
| POST | `/api/tests` | Create new test | Admin |
| GET | `/api/tests/:id` | Get test details | Admin |
| PUT | `/api/tests/:id` | Update test | Admin |
| DELETE | `/api/tests/:id` | Delete test | Admin |
| POST | `/api/tests/:id/assign` | Assign candidate | Admin |
| GET | `/api/tests/:id/candidates` | List assigned candidates | Admin |

### Question Routes (`/api/questions`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/questions/mcq` | List MCQ questions | Admin |
| GET | `/api/questions/mcq/:id` | Get single MCQ | Admin |
| POST | `/api/questions/mcq` | Create MCQ | Admin |
| GET | `/api/questions/coding` | List coding questions | Admin |
| GET | `/api/questions/coding/:id` | Get single coding | Admin |
| POST | `/api/questions/coding` | Create coding question | Admin |

### Candidate Routes (`/api/candidates`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/candidates` | List all candidates | Admin |
| GET | `/api/candidates/:id` | Get candidate details | Admin |
| GET | `/api/candidates/:id/test` | Get candidate's assigned test | Candidate |
| GET | `/api/candidates/:id/questions` | Get test questions | Candidate |

### Answer Submission Routes (`/api/answers`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/answers/save` | Save single answer (autosave) | Candidate |
| POST | `/api/answers/submit` | Submit all answers (final) | Candidate |
| POST | `/api/answers/submit-bulk` | Submit multiple at once | Candidate |

**Request Example:**
```bash
POST /api/answers/save
{
  "candidate_id": "uuid",
  "test_id": "uuid",
  "question_id": "123",
  "question_type": "multiple_choice",
  "selected_option": "B"
}
```

### Report Routes (`/api/reports`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/reports` | List all reports | Admin |
| GET | `/api/reports/:candidate_id` | Get candidate report | Admin |
| GET | `/api/reports/:candidate_id/pdf` | Download PDF report | Admin |

### Code Execution Routes (`/api/execute-code`)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/execute-code` | Run code in sandbox | Candidate |

**Request Example:**
```bash
POST /api/execute-code
{
  "code": "print('Hello World')",
  "language": "Python"
}
# Response: { "output": "Hello World\n", "error": null }
```

### Utility Routes

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/health` | Health check | No |
| GET | `/docs` | Swagger API docs | No |
| GET | `/redoc` | ReDoc API docs | No |

---

## 🔐 Authentication Flow

### Admin Flow

```
1. Admin navigates to /login
2. Enters email + password
3. Frontend sends POST /api/auth/login
4. Backend validates, returns JWT token
5. Frontend stores token in localStorage/authStore
6. All subsequent requests include: Authorization: Bearer <token>
7. Protected routes check authStore for valid token
```

### Candidate Flow

```
1. Admin creates test and assigns candidate
2. System generates unique token (e.g., "TOKEN-ABC123")
3. Admin shares token with candidate
4. Candidate navigates to /candidate/login
5. Enters token
6. Frontend sends POST /api/auth/token-login
7. Backend validates token, returns candidate + test info
8. Frontend stores in candidateTestStore
9. Candidate can access their test
```

---

## 🛡️ Route Protection

### Frontend Protection

Located in: `frontend/src/App.tsx`

```typescript
// Protected route wrapper
const ProtectedRoute = ({ children, requiredRole }) => {
  const { user, isAuthenticated } = useAuthStore();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }
  
  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/" />;
  }
  
  return children;
};

// Usage
<Route 
  path="/admin/*" 
  element={
    <ProtectedRoute requiredRole="admin">
      <AdminLayout />
    </ProtectedRoute>
  } 
/>
```

### Backend Protection

Located in: `backend/main.py`

```python
from fastapi import Depends, HTTPException
from token_manager import verify_token

async def get_current_user(token: str = Depends(oauth2_scheme)):
    user = verify_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid token")
    return user

async def require_admin(user = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin required")
    return user

# Usage
@app.get("/api/tests")
async def get_tests(user = Depends(require_admin)):
    # Only admins can access
    return tests
```

---

## 📱 Navigation Flow Diagrams

### Admin User Journey

```
Landing Page (/)
      │
      ▼
Admin Login (/login)
      │
      ▼ (on success)
Admin Dashboard (/admin)
      │
      ├── Tests (/admin/tests)
      │     ├── Create Test (/admin/tests/create)
      │     └── Test Detail (/admin/tests/:id)
      │           └── Assign Candidates
      │
      ├── Questions (/admin/questions)
      │     ├── MCQ List (/admin/questions/mcq)
      │     └── Coding List (/admin/questions/coding)
      │
      ├── Candidates (/admin/candidates)
      │
      └── Reports (/admin/reports)
            └── Report Detail (/admin/reports/:id)
                  └── Download PDF
```

### Candidate User Journey

```
Landing Page (/)
      │
      ▼
Candidate Login (/candidate/login)
      │
      ▼ (enter token)
Candidate Dashboard (/candidate)
      │
      ▼
Test Rules (/candidate/test/rules)
      │
      ▼ (accept rules)
MCQ Section (/candidate/test/mcq)
      │
      ▼ (complete MCQs)
Coding Section (/candidate/test/coding)
      │
      ▼ (complete coding)
Review (/candidate/test/review)
      │
      ▼ (submit)
Complete (/candidate/test/complete)
```

---

## 🔗 API to Frontend Mapping

| User Action | Frontend Route | API Call |
|-------------|----------------|----------|
| Admin logs in | `/login` | `POST /api/auth/login` |
| View all tests | `/admin/tests` | `GET /api/tests` |
| Create test | `/admin/tests/create` | `POST /api/tests` |
| Assign candidate | `/admin/tests/:id` | `POST /api/tests/:id/assign` |
| Candidate logs in | `/candidate/login` | `POST /api/auth/token-login` |
| Start test | `/candidate/test` | `GET /api/candidates/:id/questions` |
| Save answer | `/candidate/test/mcq` | `POST /api/answers/save` |
| Run code | `/candidate/test/coding` | `POST /api/execute-code` |
| Submit test | `/candidate/test/review` | `POST /api/answers/submit` |
| View report | `/admin/reports/:id` | `GET /api/reports/:id` |
| Download PDF | `/admin/reports/:id` | `GET /api/reports/:id/pdf` |

---

## 📝 Notes

- All API routes are prefixed with `/api`
- Frontend development server proxies `/api` requests to backend
- JWT tokens expire after 24 hours
- Candidate tokens are single-use (marked used after test completion)
- Code execution has a 10-second timeout

---

*Last Updated: December 2024*
