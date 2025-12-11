# 3-Portal Architecture Plan

## Portal 1: Admin & Test Setting (Port 3000)
- **Purpose**: Admin dashboard for creating and managing tests, assigning candidates
- **Features**:
  - Create/Edit/Publish Tests
  - Manage MCQ & Coding Questions
  - Assign Tests to Candidates
  - Generate Tokens for Candidates
  - View Reports & Analytics
  - User Management

## Portal 2: Candidate Exam (Port 8080) 
- **Purpose**: Candidate portal for taking exams using generated tokens
- **Features**:
  - Login with token
  - View Assigned Tests
  - Take MCQ Questions
  - Code in IDE
  - Submit Answers
  - View Score Feedback

## Portal 3: Reports & Analytics (Port 3001)
- **Purpose**: Reporting and analytics dashboard for admins and candidates
- **Features**:
  - View Test Reports
  - Analytics Dashboard
  - Score Distribution
  - Performance Insights
  - Export Reports

## Implementation Strategy

### Backend Changes (main.py)
- Add role-based route filtering (admin-only, candidate-only, viewer)
- Implement token generation endpoint for admins
- Add token validation middleware for candidates
- Create separate endpoints for each portal's needs

### Frontend Changes
- Create 3 separate entry points (apps) using Vite
- Portal 1 (Admin): /admin with admin routes
- Portal 2 (Candidate): /candidate with candidate routes  
- Portal 3 (Reports): /reports with analytics routes
- Or use single React app with route-based portal switching

### Database
- All 3 portals share same PostgreSQL + MongoDB
- Use role-based authorization at API level
- Token table in PostgreSQL for secure candidate access

