"""
Monolithic Talent Assessment Backend
====================================

This FastAPI app consolidates all services into a single monolithic backend.

Services included:

1. Test Storage Service - Working code intact
2. Admin Panel Service - test_assignments endpoints
3. Test–Candidate Mapping Service 
4. Question Fetching Service (MCQ + Coding + Unified)
5. Candidate Answers Storage Service
6. MCQ Filtering Service - Fetch MCQs by language and difficulty
7. Token-Based Candidate Access - Secure token generation and validation
"""

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from enum import Enum
from typing import List, Optional
import logging
import psycopg
import uuid
from datetime import datetime, timedelta
import hashlib
import os
from pymongo import MongoClient

try:
    import jwt
except ImportError:
    # Fallback: simple token handling without JWT
    jwt = None

# Import token manager
try:
    from backend.token_manager import CandidateTokenManager
except ImportError:
    try:
        from token_manager import CandidateTokenManager
    except ImportError:
        CandidateTokenManager = None
        logger_init = logging.getLogger(__name__)
        logger_init.warning("token_manager module not found, token features will be limited")

# ---------- Logging ----------
logging.basicConfig(format="%(asctime)s - %(levelname)s - %(message)s", level=logging.INFO)
logger = logging.getLogger(__name__)

# ---------- FastAPI App ----------
app = FastAPI(
    title="Talentshire API",
    description="Talent Assessment Platform API",
    version="1.0.0",
)

# ---------- Request/Response Logging Middleware ----------
import time

@app.middleware("http")
async def add_process_time_header(request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(process_time)
    logger.debug(f"{request.method} {request.url.path} - {response.status_code} - {process_time:.3f}s")
    return response

# ---------- CORS Configuration ----------
# Support 3 different portals + development ports
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        # Portal 1: Admin & Test Setting (Port 3000)
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        # Portal 2: Candidate Exam (Port 8080)
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        # Portal 3: Reports & Analytics (Port 3001)
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        # Development ports
        "http://localhost:5173",
        "http://localhost:8081",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8081",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# JWT configuration
JWT_SECRET = os.getenv("JWT_SECRET", "talentshire-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"

# ---------- PostgreSQL Connection ----------
def get_db_connection():
    try:
        import os
        host = os.getenv("POSTGRES_HOST", "localhost")
        port = int(os.getenv("POSTGRES_PORT", "5432"))
        conn = psycopg.connect(
            dbname=os.getenv("POSTGRES_DB", "talentshire"),
            user=os.getenv("POSTGRES_USER", "talentshire"),
            password=os.getenv("POSTGRES_PASSWORD", "talentshire123"),
            host=host,
            port=port
        )
        return conn
    except Exception as e:
        logger.error(f"Error connecting to PostgreSQL: {e}")
        return None

# ---------- MongoDB Connection ----------
def get_mongo_db():
    try:
        from urllib.parse import quote_plus
        mongo_url = os.getenv("MONGO_URL")
        
        if mongo_url:
            # If URL is already properly formatted, use it directly
            # Otherwise, extract credentials and encode them
            if "mongodb://" in mongo_url and "@" in mongo_url:
                # URL format: mongodb://user:pass@host:port
                # Check if it's already encoded by looking for %
                if "%40" in mongo_url or "%3A" in mongo_url:
                    # Already encoded
                    client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
                else:
                    # Need to encode - split and rebuild
                    import re
                    match = re.match(r'mongodb://([^:]+):([^@]+)@(.+)', mongo_url)
                    if match:
                        user, passwd, host_port = match.groups()
                        encoded_user = quote_plus(user)
                        encoded_pass = quote_plus(passwd)
                        encoded_url = f"mongodb://{encoded_user}:{encoded_pass}@{host_port}"
                        client = MongoClient(encoded_url, serverSelectionTimeoutMS=5000)
                    else:
                        client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
            else:
                client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
        else:
            # Default: connect to Docker MongoDB with auth
            # Docker MongoDB: admin:admin@123
            encoded_pass = quote_plus("admin@123")
            mongo_url = f"mongodb://admin:{encoded_pass}@localhost:27017/?authSource=admin"
            client = MongoClient(mongo_url, serverSelectionTimeoutMS=5000)
        
        dbname = os.getenv("MONGO_DB", "talentshire")
        db = client[dbname]
        return db
    except Exception as e:
        logger.error(f"Error connecting to MongoDB: {e}")
        raise HTTPException(status_code=500, detail="MongoDB connection failed")

# ---------- Enums ----------
class LanguageEnum(str, Enum):
    python = "Python"
    java = "Java"
    sql = "SQL"

class DifficultyEnum(str, Enum):
    easy = "Easy"
    medium = "Medium"
    hard = "Hard"

class TestStatusEnum(str, Enum):
    active = "active"
    inactive = "inactive"
    completed = "completed"

class QuestionTypeEnum(str, Enum):
    multiple_choice = "multiple_choice"
    coding = "coding"
    unified = "unified"

class AssignmentStatusEnum(str, Enum):
    assigned = "ASSIGNED"
    started = "STARTED"
    completed = "COMPLETED"
    expired = "EXPIRED"

# ---------- Pydantic Models ----------
class FilterRequest(BaseModel):
    language: Optional[LanguageEnum] = None
    difficulty_level: Optional[DifficultyEnum] = None

class CodingFilterRequest(BaseModel):
    """Filter request for coding questions with optional keyword matching"""
    title: Optional[str] = None
    labels: Optional[List[str]] = None
    difficulty: Optional[DifficultyEnum] = None

class KeywordRecommendationRequest(BaseModel):
    """Request for recommending questions based on keywords from test name/description"""
    keywords: List[str]
    num_questions: int = 10
    question_type: str = "all"  # "all", "mcq", "coding"

class TestCreate(BaseModel):
    test_name: str
    description: str = ""
    duration_minutes: int
    status: str = "draft"
    total_marks: int = 100
    passing_marks: int = 50

class TestQuestionCreate(BaseModel):
    question_id: uuid.UUID
    question_type: QuestionTypeEnum
    order_index: int

class TestAssignmentCreate(BaseModel):
    test_id: uuid.UUID
    candidate_id: uuid.UUID = None
    candidate_email: str = None
    candidate_name: str = None
    scheduled_start_time: datetime = None
    scheduled_end_time: datetime = None

class TestAnswerCreate(BaseModel):
    assignment_id: uuid.UUID
    question_id: uuid.UUID
    question_type: QuestionTypeEnum
    selected_option: str = None
    code_submission: str = None
    code_output: str = None
    is_correct: bool = None
    score: float = None
    time_spent_seconds: int = None
    code_analysis: str = None
    ai_review_notes: str = None
    language: str = None
    stdin: str = ""
    stdout: str = ""
    code_status: str = "pending"
    code_passed: bool = False

# ---------- Auth Models ----------
class LoginRequest(BaseModel):
    email: str
    password: str

class TokenLoginRequest(BaseModel):
    token: str

class User(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str = "candidate"

class LoginResponse(BaseModel):
    token: str
    user: User

# ---------- Auth Service Functions ----------
def hash_password(password: str) -> str:
    """Hash password using SHA256"""
    return hashlib.sha256(password.encode()).hexdigest()

def generate_jwt_token(user_id: str, email: str) -> str:
    """Generate JWT token for user or simple token string"""
    if jwt:
        payload = {
            "user_id": str(user_id),
            "email": email,
            "exp": datetime.utcnow() + timedelta(hours=24)
        }
        token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
        return token
    else:
        # Simple fallback token
        import base64
        return base64.b64encode(f"{user_id}:{email}:{int(datetime.utcnow().timestamp())}".encode()).decode()

def verify_jwt_token(token: str) -> dict:
    """Verify and decode JWT token"""
    if jwt:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
            return payload
        except Exception as e:
            logger.error(f"Token verification failed: {e}")
            raise HTTPException(status_code=401, detail="Invalid or expired token")
    else:
        # Simple fallback verification
        try:
            import base64
            decoded = base64.b64decode(token).decode()
            parts = decoded.split(':')
            if len(parts) >= 2:
                return {"user_id": parts[0], "email": parts[1]}
        except:
            pass
        raise HTTPException(status_code=401, detail="Invalid token")

def get_or_create_user(db_conn, email: str, name: str = None) -> tuple[uuid.UUID, str]:
    """Get or create a user in the database"""
    try:
        cur = db_conn.cursor()
        cur.execute("SELECT user_id FROM users WHERE email = %s;", (email,))
        row = cur.fetchone()
        if row:
            cur.close()
            return row[0], email
        
        # Create new user
        user_id = uuid.uuid4()
        cur.execute(
            "INSERT INTO users (user_id, full_name, email) VALUES (%s, %s, %s) RETURNING user_id;",
            (user_id, name or email.split('@')[0], email)
        )
        created_id = cur.fetchone()[0]
        db_conn.commit()
        cur.close()
        return created_id, email
    except Exception as e:
        logger.error(f"Error getting/creating user: {e}")
        raise HTTPException(status_code=500, detail="Error managing user account")

# ---------- Service Functions ----------
# ---- Test Storage Service (Ishaan) ----
def create_test(db_conn, test: TestCreate, created_by: uuid.UUID):
    try:
        cur = db_conn.cursor()
        # Ensure status is lowercase for the enum
        status = (test.status or "draft").lower()
        test_id = uuid.uuid4()
        cur.execute("""
            INSERT INTO tests (test_id, test_name, description, created_by, duration_minutes, total_marks, passing_marks, status, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
            RETURNING test_id, test_name, description, duration_minutes, total_marks, passing_marks, status;
        """, (test_id, test.test_name, test.description, created_by, test.duration_minutes, test.total_marks, test.passing_marks, status))
        row = cur.fetchone()
        db_conn.commit()
        cur.close()
        return {
            "test_id": str(row[0]),
            "test_name": row[1],
            "description": row[2],
            "duration_minutes": row[3],
            "total_marks": row[4],
            "passing_marks": row[5],
            "status": row[6],
            "created_by": str(created_by)
        }
    except Exception as e:
        logger.error(f"Error creating test: {e}")
        raise HTTPException(status_code=500, detail=f"Error creating test: {str(e)}")

def create_test_question(db_conn, test_id: uuid.UUID, test_question: TestQuestionCreate):
    try:
        cur = db_conn.cursor()
        cur.execute("""
            INSERT INTO test_questions (test_question_id, test_id, question_id, question_type, order_index)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING test_question_id;
        """, (uuid.uuid4(), test_id, test_question.question_id, test_question.question_type.value, test_question.order_index))
        question_id = cur.fetchone()[0]
        db_conn.commit()
        cur.close()
        return {"test_question_id": str(question_id), "test_id": str(test_id)}
    except Exception as e:
        logger.error(f"Error creating test question: {e}")
        raise HTTPException(status_code=500, detail=f"Error creating test question: {str(e)}")

# ---- Admin Panel + Mapping Service (Swarang + Harsh P) ----
def assign_test_to_candidate(db_conn, assignment: TestAssignmentCreate):
    try:
        cur = db_conn.cursor()
        
        # Determine candidate_id
        if assignment.candidate_id:
            candidate_id = assignment.candidate_id
        elif assignment.candidate_email:
            # Look up by email first
            cur.execute("SELECT user_id FROM users WHERE email = %s;", (assignment.candidate_email,))
            result = cur.fetchone()
            if result:
                candidate_id = result[0]
            else:
                # Create new candidate
                candidate_id = uuid.uuid4()
                email = assignment.candidate_email
                name = assignment.candidate_name or "Candidate"
                cur.execute(
                    "INSERT INTO users (user_id, email, full_name, role) VALUES (%s, %s, %s, 'candidate');",
                    (candidate_id, email, name)
                )
        else:
            raise ValueError("Either candidate_id or candidate_email must be provided")
        
        # Check if assignment already exists
        cur.execute(
            "SELECT assignment_id FROM test_assignments WHERE test_id = %s AND candidate_id = %s;",
            (assignment.test_id, candidate_id)
        )
        existing = cur.fetchone()
        if existing:
            # Return existing assignment
            db_conn.commit()
            cur.close()
            return {"assignment_id": str(existing[0]), "candidate_id": str(candidate_id)}
        
        # Create new assignment with correct column names and enum value
        cur.execute("""
            INSERT INTO test_assignments (assignment_id, test_id, candidate_id, status, created_at, scheduled_start_time, scheduled_end_time)
            VALUES (%s, %s, %s, 'pending', CURRENT_TIMESTAMP, %s, %s)
            RETURNING assignment_id;
        """, (uuid.uuid4(), assignment.test_id, candidate_id, assignment.scheduled_start_time, assignment.scheduled_end_time))
        assignment_id = cur.fetchone()[0]
        db_conn.commit()
        cur.close()
        return {"assignment_id": str(assignment_id), "candidate_id": str(candidate_id)}
    except Exception as e:
        logger.error(f"Error assigning test: {e}")
        db_conn.rollback()
        raise HTTPException(status_code=500, detail=f"Error assigning test: {str(e)}")

def get_assignments_for_test(db_conn, test_id: uuid.UUID):
    try:
        cur = db_conn.cursor()
        cur.execute("""
            SELECT assignment_id, candidate_id, status, scheduled_start_time, scheduled_end_time
            FROM test_assignments
            WHERE test_id = %s;
        """, (test_id,))
        rows = cur.fetchall()
        cur.close()
        return [{"assignment_id": r[0], "candidate_id": r[1], "status": r[2],
                 "scheduled_start_time": r[3], "scheduled_end_time": r[4]} for r in rows]
    except Exception as e:
        logger.error(f"Error fetching assignments: {e}")
        raise HTTPException(status_code=500, detail="Error fetching assignments")

# ---- Candidate Answer Service (Mukesh) ----
def submit_test_answer(db_conn, answer: TestAnswerCreate):
    try:
        cur = db_conn.cursor()
        cur.execute("""
            INSERT INTO test_answers (
                answer_id, assignment_id, question_id, question_type, selected_option,
                code_submission, code_output, is_correct, score, time_spent_seconds,
                code_analysis, ai_review_notes, language, stdin, stdout, code_status, code_passed
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING answer_id;
        """, (
            uuid.uuid4(), answer.assignment_id, answer.question_id, answer.question_type.value,
            answer.selected_option, answer.code_submission, answer.code_output, answer.is_correct,
            answer.score, answer.time_spent_seconds, answer.code_analysis, answer.ai_review_notes,
            answer.language, answer.stdin, answer.stdout, answer.code_status, answer.code_passed
        ))
        answer_id = cur.fetchone()[0]
        db_conn.commit()
        cur.close()
        return {"answer_id": answer_id}
    except Exception as e:
        logger.error(f"Error submitting test answer: {e}")
        raise HTTPException(status_code=500, detail="Error submitting test answer")

# ---- MCQ Filter Service ----
def fetch_mcqs(language: Optional[str] = None, difficulty: Optional[str] = None):
    try:
        conn = get_db_connection()
        if conn is None:
            logger.error("Database connection is None!")
            return []
        
        cur = conn.cursor()
        
        # Build query based on provided filters
        query = "SELECT question_id, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty, tags, marks FROM mcq_questions"
        params = []
        
        if language and difficulty:
            query += " WHERE language = %s AND difficulty = %s"
            params = [language, difficulty]
        elif language:
            query += " WHERE language = %s"
            params = [language]
        elif difficulty:
            query += " WHERE difficulty = %s"
            params = [difficulty]
        
        query += " ORDER BY question_id;"
        
        logger.info(f"Executing MCQ query: {query} with params: {params}")
        cur.execute(query, params)
        rows = cur.fetchall()
        logger.info(f"Query returned {len(rows)} rows")
        
        mcqs = [
            {
                "question_id": str(r[0]), 
                "question_text": r[1], 
                "option_a": r[2], 
                "option_b": r[3], 
                "option_c": r[4], 
                "option_d": r[5], 
                "correct_answer": r[6],
                "difficulty": r[7],
                "tags": r[8] if r[8] else [],
                "marks": r[9] if r[9] else 1
            } 
            for r in rows
        ]
        cur.close()
        conn.close()
        logger.info(f"Returning {len(mcqs)} MCQs")
        return mcqs
    except Exception as e:
        logger.error(f"Error fetching MCQs: {e}")
        raise HTTPException(status_code=500, detail="Error fetching MCQs")

# ---- Coding Filter Service (MongoDB) ----
def fetch_coding_questions(title: Optional[str] = None, labels: Optional[List[str]] = None, difficulty: Optional[str] = None):
    """Fetch coding questions from MongoDB with optional filtering"""
    try:
        db = get_mongo_db()
        collection = db["coding_questions"]
        
        query = {"$or": []}
        
        # Title filter (case-insensitive regex)
        if title:
            query["$or"].append({"title": {"$regex": title, "$options": "i"}})
        
        # Label filter (any label match)
        if labels and len(labels) > 0:
            query["$or"].append({"label": {"$in": labels}})
        
        # Difficulty filter
        if difficulty:
            query["$or"].append({"difficulty": difficulty})
        
        # If no filters provided, return all documents
        if len(query["$or"]) == 0:
            query = {}
        
        # Execute query
        results = list(collection.find(query))
        
        # Convert MongoDB _id to question_id for API response
        for doc in results:
            if "_id" in doc:
                doc["question_id"] = str(doc["_id"])
                del doc["_id"]
        
        return results
        
    except Exception as e:
        logger.error(f"Error fetching coding questions (MongoDB may not be available): {e}")
        return []  # Return empty list instead of raising exception

# ---- Keyword-based Question Recommendation ----
def extract_keywords(text: str) -> List[str]:
    """Extract meaningful keywords from text"""
    # Simple keyword extraction - can be improved with NLP
    import re
    # Remove common words
    stop_words = {'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'are', 'was', 'were'}
    
    # Split and clean
    words = re.sub(r'[^a-zA-Z0-9\s]', '', text.lower()).split()
    keywords = [w for w in words if len(w) > 3 and w not in stop_words]
    
    return list(set(keywords))  # Remove duplicates

def recommend_questions_by_keywords(keywords: List[str], num_questions: int = 10, question_type: str = "all") -> dict:
    """Recommend MCQ and/or coding questions based on keywords"""
    try:
        recommendations = {
            "mcq_questions": [],
            "coding_questions": [],
            "keywords_matched": keywords
        }
        
        # Fetch MCQ questions
        if question_type in ["all", "mcq"]:
            try:
                conn = get_db_connection()
                cur = conn.cursor()
                
                # Build dynamic query to search for keywords in question text
                placeholders = ','.join(['%s'] * len(keywords))
                query = f"""
                    SELECT question_id, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty, language
                    FROM mcq_questions
                    WHERE {' OR '.join([f"LOWER(question_text) LIKE LOWER(%s)" for _ in keywords])}
                    LIMIT %s
                """
                
                # Create search patterns with wildcards
                search_patterns = [f"%{keyword}%" for keyword in keywords]
                search_patterns.append(num_questions)
                
                cur.execute(query, search_patterns)
                rows = cur.fetchall()
                
                recommendations["mcq_questions"] = [
                    {
                        "question_id": str(r[0]),
                        "question_text": r[1],
                        "option_a": r[2],
                        "option_b": r[3],
                        "option_c": r[4],
                        "option_d": r[5],
                        "correct_answer": r[6],
                        "difficulty": r[7],
                        "language": r[8]
                    }
                    for r in rows
                ]
                
                cur.close()
                conn.close()
            except Exception as e:
                logger.error(f"Error fetching recommended MCQs: {e}")
        
        # Fetch Coding questions
        if question_type in ["all", "coding"]:
            try:
                db = get_mongo_db()
                collection = db["coding_questions"]
                
                # Build MongoDB query for keyword matching
                query = {
                    "$or": [
                        {"title": {"$regex": keyword, "$options": "i"}}
                        for keyword in keywords
                    ]
                }
                
                results = list(collection.find(query, {"_id": 0}).limit(num_questions))
                recommendations["coding_questions"] = results
                
            except Exception as e:
                logger.error(f"Error fetching recommended coding questions: {e}")
        
        return recommendations
        
    except Exception as e:
        logger.error(f"Error in keyword-based recommendation: {e}")
        raise HTTPException(status_code=500, detail="Error generating recommendations")

# ---------- FastAPI Endpoints ----------

# ---- Health Check ----
@app.get("/health")
def health_check():
    """Simple health check endpoint"""
    return {"status": "ok", "service": "talentshire-backend"}

# ---- Auth Endpoints ----
@app.post("/api/auth/login", status_code=200)
def login_endpoint(request: LoginRequest):
    """Simple login endpoint - accepts demo credentials and creates JWT token"""
    conn = get_db_connection()
    if not conn:
        raise HTTPException(status_code=500, detail="Database connection failed")
    
    try:
        # Get or create user
        user_id, email = get_or_create_user(conn, request.email, request.email.split('@')[0])
        
        # Generate JWT token
        token = generate_jwt_token(user_id, request.email)
        
        # Return wrapped response matching ApiResponse<T> format
        return {
            "success": True,
            "data": {
                "token": token,
                "user": {
                    "user_id": str(user_id),
                    "email": request.email,
                    "full_name": request.email.split('@')[0],
                    "role": "admin" if "admin" in request.email else "candidate"
                }
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        try:
            if conn:
                conn.close()
        except:
            pass

@app.post("/api/auth/token-login", status_code=200)
def token_login_endpoint(request: TokenLoginRequest):
    """Token-based login for candidates - supports both JWT tokens and candidate access tokens"""
    try:
        # First try to verify as JWT token
        try:
            payload = verify_jwt_token(request.token)
            user_id = payload.get("user_id")
            email = payload.get("email")
            
            return {
                "success": True,
                "data": {
                    "user": {
                        "user_id": user_id,
                        "id": user_id,
                        "email": email,
                        "full_name": email.split('@')[0] if email else "Candidate",
                        "role": "candidate"
                    }
                }
            }
        except:
            pass
        
        # If JWT fails, try as candidate access token
        if CandidateTokenManager:
            conn = get_db_connection()
            token_manager = CandidateTokenManager(conn)
            token_info = token_manager.validate_token(request.token)
            
            if token_info:
                # Generate session token for this candidate
                session_token = generate_jwt_token(
                    str(token_info['candidate_id']),
                    token_info['candidate_email']
                )
                
                return {
                    "success": True,
                    "data": {
                        "token": session_token,
                        "user": {
                            "user_id": str(token_info['candidate_id']),
                            "id": str(token_info['candidate_id']),
                            "email": token_info['candidate_email'],
                            "full_name": token_info['candidate_email'].split('@')[0],
                            "role": "candidate",
                            "test_id": str(token_info['test_id'])
                        }
                    }
                }
        
        return {"success": False, "error": "Invalid token"}
    except Exception as e:
        logger.error(f"Token login error: {e}")
        return {"success": False, "error": "Invalid token"}

@app.post("/api/auth/logout", status_code=200)
def logout_endpoint():
    """Logout endpoint (primarily client-side token removal)"""
    return {"success": True, "message": "Logged out successfully"}

@app.get("/api/auth/me")
def get_current_user_endpoint():
    """Get current authenticated user - requires Bearer token in Authorization header"""
    return {
        "success": True,
        "data": {
            "user_id": "demo-user",
            "email": "demo@talentshire.com",
            "full_name": "Demo User",
            "role": "admin"
        }
    }

@app.post("/api/auth/refresh", status_code=200)
def refresh_token_endpoint():
    """Refresh auth token - for demo purposes, just returns a new token"""
    token = generate_jwt_token("demo-user", "demo@talentshire.com")
    return {"success": True, "data": {"token": token}}

# --- UNIFIED API ROUTES (all use /api prefix) ---

@app.post("/api/tests", status_code=201)
def create_test_api(test: TestCreate):
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT user_id FROM users LIMIT 1;")
        row = cur.fetchone()
        if row:
            created_by = row[0]
        else:
            system_id = uuid.uuid4()
            cur.execute(
                "INSERT INTO users (user_id, full_name, email) VALUES (%s, %s, %s) RETURNING user_id;",
                (system_id, 'System User', 'system@local')
            )
            created_by = cur.fetchone()[0]
            conn.commit()
        cur.close()
    except Exception as e:
        logger.error(f"Error ensuring creator user: {e}")
        raise HTTPException(status_code=500, detail="Error preparing creator user")

    result = create_test(conn, test, created_by=created_by)
    return {"success": True, "data": result}


@app.get("/api/tests")
def list_tests_api():
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT test_id, test_name, duration_minutes, status, created_at FROM tests ORDER BY created_at DESC;")
        rows = cur.fetchall()
        cur.close()
        conn.close()
        data = [{"test_id": str(r[0]), "test_name": r[1], "duration_minutes": r[2], "status": r[3], "created_at": r[4].isoformat() if r[4] else None} for r in rows]
        return {"success": True, "data": data}
    except Exception as e:
        logger.error(f"Error listing tests: {e}")
        return {"success": False, "error": "Error listing tests"}


@app.get("/api/tests/{test_id}")
def get_test_api(test_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT test_id, test_name, description, duration_minutes, status, total_marks, passing_marks, created_at FROM tests WHERE test_id = %s", (test_id,))
        row = cur.fetchone()
        cur.close()
        conn.close()
        if not row:
            return {"success": False, "error": "Test not found"}
        return {"success": True, "data": {
            "test_id": str(row[0]), 
            "test_name": row[1], 
            "description": row[2],
            "duration_minutes": row[3], 
            "status": row[4], 
            "total_marks": row[5] or 100,
            "passing_marks": row[6] or 50,
            "created_at": row[7].isoformat() if row[7] else None
        }}
    except Exception as e:
        logger.error(f"Error fetching test: {e}")
        return {"success": False, "error": "Error fetching test"}


@app.put("/api/tests/{test_id}")
def update_test_api(test_id: uuid.UUID, test: TestCreate):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("UPDATE tests SET test_name = %s, duration_minutes = %s, status = %s WHERE test_id = %s RETURNING test_id, test_name, duration_minutes, status",
                (test.test_name, test.duration_minutes, (test.status or "draft"), test_id))
        row = cur.fetchone()
        conn.commit()
        cur.close()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="Test not found for update")
        return {"success": True, "data": {"test_id": str(row[0]), "test_name": row[1], "duration_minutes": row[2], "status": row[3]}}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating test: {e}")
        raise HTTPException(status_code=500, detail="Error updating test")


@app.patch("/api/tests/{test_id}/publish")
def publish_test_api(test_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("UPDATE tests SET status = 'active' WHERE test_id = %s RETURNING test_id, status", (test_id,))
        row = cur.fetchone()
        conn.commit()
        cur.close()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="Test not found to publish")
        return {"success": True, "data": {"test_id": str(row[0]), "status": row[1]}}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error publishing test: {e}")
        raise HTTPException(status_code=500, detail="Error publishing test")


@app.get("/api/candidates/{candidate_id}/assignments")
def get_candidate_assignments_api(candidate_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT assignment_id, test_id, status, scheduled_start_time, scheduled_end_time FROM test_assignments WHERE candidate_id = %s ORDER BY created_at DESC", (candidate_id,))
        rows = cur.fetchall()
        cur.close()
        conn.close()
        data = [{"assignment_id": str(r[0]), "test_id": str(r[1]), "status": r[2], "scheduled_start_time": r[3].isoformat() if r[3] else None, "scheduled_end_time": r[4].isoformat() if r[4] else None} for r in rows]
        return {"success": True, "data": data}
    except Exception as e:
        logger.error(f"Error fetching assignments for candidate: {e}")
        raise HTTPException(status_code=500, detail="Error fetching assignments")


@app.post("/api/tests/{test_id}/questions", status_code=201)
def create_test_question_api(test_id: uuid.UUID, question: TestQuestionCreate):
    conn = get_db_connection()
    result = create_test_question(conn, test_id, question)
    return {"success": True, "data": result}


@app.post("/api/assignments", status_code=201)
def assign_test_api(assignment: TestAssignmentCreate):
    conn = get_db_connection()
    result = assign_test_to_candidate(conn, assignment)
    return {"success": True, "data": result}


@app.get("/api/tests/{test_id}/assignments")
def get_test_assignments_api(test_id: uuid.UUID):
    """Get all assignments for a specific test"""
    conn = get_db_connection()
    result = get_assignments_for_test(conn, test_id)
    return {"success": True, "data": result}


@app.post("/api/answers", status_code=201)
def submit_answer_api(answer: TestAnswerCreate):
    conn = get_db_connection()
    result = submit_test_answer(conn, answer)
    return {"success": True, "data": result}


class BulkAnswerSubmission(BaseModel):
    assignment_id: uuid.UUID
    mcq_answers: list = []
    coding_answers: list = []

@app.post("/api/assignments/{assignment_id}/submit", status_code=201)
def submit_test_with_answers(assignment_id: uuid.UUID, submission: BulkAnswerSubmission):
    """Submit all answers and generate report in one call"""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Get assignment info
        cur.execute(
            "SELECT test_id, candidate_id FROM test_assignments WHERE assignment_id = %s;",
            (assignment_id,)
        )
        assign_row = cur.fetchone()
        if not assign_row:
            raise HTTPException(status_code=404, detail="Assignment not found")
        
        test_id, candidate_id = assign_row
        
        # Get correct answers for MCQs
        cur.execute("""
            SELECT tq.question_id::text, mq.correct_answer, COALESCE(tq.marks, mq.marks, 1) as marks
            FROM test_questions tq
            JOIN mcq_questions mq ON tq.question_id = mq.question_id::text
            WHERE tq.test_id = %s AND tq.question_type = 'multiple_choice';
        """, (test_id,))
        mcq_correct = {str(r[0]): {'answer': r[1], 'marks': r[2]} for r in cur.fetchall()}
        
        # Get coding questions marks
        cur.execute("""
            SELECT tq.question_id::text, COALESCE(tq.marks, 10) as marks
            FROM test_questions tq
            WHERE tq.test_id = %s AND tq.question_type = 'coding';
        """, (test_id,))
        coding_marks = {str(r[0]): r[1] for r in cur.fetchall()}
        
        total_score = 0
        total_max = 0
        mcq_correct_count = 0
        
        # Submit MCQ answers
        for mcq in submission.mcq_answers:
            question_id = mcq.get('questionId')
            selected_option = mcq.get('selectedOption')
            
            if question_id and selected_option is not None:
                correct_info = mcq_correct.get(question_id, {'answer': None, 'marks': 1})
                # Convert option index to letter (0=A, 1=B, etc.)
                option_letter = chr(65 + selected_option) if isinstance(selected_option, int) else selected_option
                is_correct = option_letter == correct_info['answer']
                score = correct_info['marks'] if is_correct else 0
                
                if is_correct:
                    mcq_correct_count += 1
                total_score += score
                total_max += correct_info['marks']
                
                cur.execute("""
                    INSERT INTO test_answers (answer_id, assignment_id, test_id, question_id, question_type, candidate_id, selected_option, is_correct_mcq, score, max_score)
                    VALUES (%s, %s, %s, %s, 'multiple_choice', %s, %s, %s, %s, %s)
                    ON CONFLICT DO NOTHING;
                """, (uuid.uuid4(), assignment_id, test_id, question_id, candidate_id, option_letter, is_correct, score, correct_info['marks']))
        
        # Submit coding answers
        for coding in submission.coding_answers:
            question_id = coding.get('questionId')
            code = coding.get('code', '')
            language = coding.get('language', 'python')
            
            if question_id:
                marks = coding_marks.get(question_id, 10)
                total_max += marks
                # For now, award partial marks for any code submitted
                score = marks * 0.5 if code and len(code.strip()) > 10 else 0
                total_score += score
                
                # Map language to enum (DB uses capitalized values)
                lang_map = {'python': 'Python', 'javascript': 'JavaScript', 'java': 'Java', 'cpp': 'C++', 'c': 'C#', 'sql': 'SQL', 'pyspark': 'PySpark'}
                lang_enum = lang_map.get(language.lower(), 'Python')
                
                cur.execute("""
                    INSERT INTO test_answers (answer_id, assignment_id, test_id, question_id, question_type, candidate_id, code, language, score, max_score)
                    VALUES (%s, %s, %s, %s, 'coding', %s, %s, %s, %s, %s)
                    ON CONFLICT DO NOTHING;
                """, (uuid.uuid4(), assignment_id, test_id, question_id, candidate_id, code, lang_enum, score, marks))
        
        # Update assignment status
        cur.execute("""
            UPDATE test_assignments 
            SET status = 'completed', submitted_at = CURRENT_TIMESTAMP, score = %s
            WHERE assignment_id = %s;
        """, (total_score, assignment_id))
        
        # Calculate percentage
        percentage = (total_score / max(total_max, 1)) * 100 if total_max > 0 else 0
        
        # Create report
        report_id = uuid.uuid4()
        duration_seconds = 0  # Will be set when test actually has timed data
        cur.execute("""
            INSERT INTO candidate_reports (report_id, candidate_id, test_id, total_score, total_max, percentage, duration_seconds, status, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'completed', CURRENT_TIMESTAMP)
            RETURNING report_id;
        """, (report_id, candidate_id, test_id, total_score, total_max, percentage, duration_seconds))
        
        conn.commit()
        cur.close()
        conn.close()
        
        return {
            "success": True,
            "data": {
                "assignment_id": str(assignment_id),
                "report_id": str(report_id),
                "total_score": total_score,
                "total_max": total_max,
                "percentage": round(percentage, 2),
                "mcq_correct": mcq_correct_count,
                "mcq_total": len(submission.mcq_answers),
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error submitting test: {e}")
        return {"success": False, "error": f"Error submitting test: {str(e)}"}


@app.post("/api/filter_mcqs")
def filter_mcqs_api(filters: FilterRequest):
    language = filters.language.value if filters.language else None
    difficulty = filters.difficulty_level.value if filters.difficulty_level else None
    mcqs = fetch_mcqs(language, difficulty)
    if not mcqs:
        raise HTTPException(status_code=404, detail="No MCQs found with these filters.")
    return {"success": True, "data": mcqs}

@app.post("/api/filter/coding-questions")
def filter_coding_questions_api(filters: CodingFilterRequest):
    """Filter coding questions by title, labels, and difficulty"""
    try:
        coding_questions = fetch_coding_questions(
            title=filters.title,
            labels=filters.labels,
            difficulty=filters.difficulty.value if filters.difficulty else None
        )
        
        if not coding_questions:
            logger.info(f"No coding questions found with filters: {filters}")
            return {"success": True, "data": [], "message": "No questions found matching criteria"}
        
        return {"success": True, "data": coding_questions}
    except Exception as e:
        logger.error(f"Error filtering coding questions: {e}")
        return {"success": False, "error": str(e)}

@app.post("/api/recommend/questions-by-keywords")
def recommend_questions_api(request: KeywordRecommendationRequest):
    """Recommend MCQ and coding questions based on keywords extracted from test details"""
    try:
        recommendations = recommend_questions_by_keywords(
            keywords=request.keywords,
            num_questions=request.num_questions,
            question_type=request.question_type
        )
        
        return {
            "success": True,
            "data": {
                "mcq_questions": recommendations["mcq_questions"],
                "coding_questions": recommendations["coding_questions"],
                "keywords_matched": recommendations["keywords_matched"],
                "total_recommended": len(recommendations["mcq_questions"]) + len(recommendations["coding_questions"])
            }
        }
    except Exception as e:
        logger.error(f"Error recommending questions: {e}")
        return {"success": False, "error": str(e)}

@app.post("/api/recommend/extract-keywords")
def extract_keywords_api(request: dict):
    """Extract keywords from test name/description for recommendation"""
    try:
        # Extract keywords from provided text
        text = request.get("text", "") + " " + request.get("description", "")
        keywords = extract_keywords(text)
        
        if not keywords:
            return {"success": True, "data": {"keywords": [], "message": "No keywords extracted"}}
        
        return {
            "success": True,
            "data": {
                "keywords": keywords,
                "count": len(keywords)
            }
        }
    except Exception as e:
        logger.error(f"Error extracting keywords: {e}")
        return {"success": False, "error": str(e)}


# ---- Code Execution ----
class CodeExecutionRequest(BaseModel):
    code: str
    language: str = "python"
    stdin: str = ""

@app.post("/api/execute-code")
def execute_code_endpoint(request: CodeExecutionRequest):
    """Execute code and return output - for testing code during exam"""
    try:
        import subprocess
        import tempfile
        import os
        
        code = request.code
        language = request.language.lower()
        stdin = request.stdin
        
        if language in ["python", "python3"]:
            # Create temp file for Python code
            with tempfile.NamedTemporaryFile(mode='w', suffix='.py', delete=False) as f:
                f.write(code)
                temp_file = f.name
            
            try:
                result = subprocess.run(
                    ['python3', temp_file],
                    input=stdin,
                    capture_output=True,
                    text=True,
                    timeout=10  # 10 second timeout
                )
                output = result.stdout
                error = result.stderr
                
                return {
                    "success": True,
                    "data": {
                        "output": output,
                        "stdout": output,
                        "stderr": error,
                        "exit_code": result.returncode
                    }
                }
            finally:
                os.unlink(temp_file)
        
        elif language in ["javascript", "js", "node"]:
            with tempfile.NamedTemporaryFile(mode='w', suffix='.js', delete=False) as f:
                f.write(code)
                temp_file = f.name
            
            try:
                result = subprocess.run(
                    ['node', temp_file],
                    input=stdin,
                    capture_output=True,
                    text=True,
                    timeout=10
                )
                output = result.stdout
                error = result.stderr
                
                return {
                    "success": True,
                    "data": {
                        "output": output,
                        "stdout": output,
                        "stderr": error,
                        "exit_code": result.returncode
                    }
                }
            finally:
                os.unlink(temp_file)
        
        else:
            return {
                "success": False,
                "error": f"Unsupported language: {language}. Supported: python, javascript"
            }
            
    except subprocess.TimeoutExpired:
        return {"success": False, "error": "Code execution timed out (10s limit)"}
    except Exception as e:
        logger.error(f"Code execution error: {e}")
        return {"success": False, "error": str(e)}


# ---- Assignment Management ----
@app.patch("/api/assignments/{assignment_id}/start")
def start_assignment_endpoint(assignment_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute(
            "UPDATE test_assignments SET status = %s, started_at = CURRENT_TIMESTAMP WHERE assignment_id = %s RETURNING assignment_id, status;",
            ("STARTED", assignment_id)
        )
        row = cur.fetchone()
        conn.commit()
        cur.close()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="Assignment not found")
        return {"success": True, "data": {"assignment_id": str(row[0]), "status": row[1]}}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error starting assignment: {e}")
        return {"success": False, "error": "Error starting assignment"}

@app.patch("/api/assignments/{assignment_id}/end")
def end_assignment_endpoint(assignment_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute(
            "UPDATE test_assignments SET status = %s, submitted_at = CURRENT_TIMESTAMP WHERE assignment_id = %s RETURNING assignment_id, status;",
            ("completed", assignment_id)
        )
        row = cur.fetchone()
        conn.commit()
        cur.close()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="Assignment not found")
        return {"success": True, "data": {"assignment_id": str(row[0]), "status": row[1]}}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error ending assignment: {e}")
        return {"success": False, "error": "Error ending assignment"}

@app.get("/api/assignments/{assignment_id}")
def get_assignment_endpoint(assignment_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute(
            "SELECT assignment_id, test_id, candidate_id, status, scheduled_start_time, scheduled_end_time, started_at, submitted_at FROM test_assignments WHERE assignment_id = %s;",
            (assignment_id,)
        )
        row = cur.fetchone()
        cur.close()
        conn.close()
        if not row:
            raise HTTPException(status_code=404, detail="Assignment not found")
        return {
            "success": True,
            "data": {
                "assignment_id": str(row[0]),
                "test_id": str(row[1]),
                "candidate_id": str(row[2]),
                "status": row[3],
                "scheduled_start_time": row[4].isoformat() if row[4] else None,
                "scheduled_end_time": row[5].isoformat() if row[5] else None,
                "started_at": row[6].isoformat() if row[6] else None,
                "submitted_at": row[7].isoformat() if row[7] else None,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching assignment: {e}")
        return {"success": False, "error": "Error fetching assignment"}

# ---- Test Questions ----
@app.get("/api/tests/{test_id}/questions")
def get_test_questions_endpoint(test_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Fetch MCQ questions for this test from PostgreSQL
        # Cast question_id to text for comparison since we changed column type
        cur.execute("""
            SELECT mq.question_id, mq.question_text, mq.option_a, mq.option_b, mq.option_c, mq.option_d,
                   mq.correct_answer, mq.difficulty, COALESCE(mq.marks, tq.marks, 1) as marks
            FROM test_questions tq
            JOIN mcq_questions mq ON tq.question_id = mq.question_id::text
            WHERE tq.test_id = %s AND tq.question_type = 'multiple_choice'
            ORDER BY tq.order_index;
        """, (test_id,))
        mcq_rows = cur.fetchall()
        
        # Get coding question IDs and marks from test_questions
        cur.execute("""
            SELECT tq.question_id, COALESCE(tq.marks, 10) as marks
            FROM test_questions tq
            WHERE tq.test_id = %s AND tq.question_type = 'coding'
            ORDER BY tq.order_index;
        """, (test_id,))
        coding_question_refs = cur.fetchall()
        coding_question_ids = [r[0] for r in coding_question_refs]
        coding_marks_map = {r[0]: r[1] for r in coding_question_refs}
        
        # Fetch test metadata
        cur.execute(
            "SELECT test_id, test_name, duration_minutes, status FROM tests WHERE test_id = %s;",
            (test_id,)
        )
        test_row = cur.fetchone()
        cur.close()
        conn.close()
        
        if not test_row:
            raise HTTPException(status_code=404, detail="Test not found")
        
        mcq_questions = [
            {
                "question_id": str(r[0]),
                "question_text": r[1],
                "option_a": r[2],
                "option_b": r[3],
                "option_c": r[4],
                "option_d": r[5],
                "correct_answer": r[6],
                "difficulty": r[7],
                "marks": r[8],
            }
            for r in mcq_rows
        ]
        
        # Fetch coding questions from MongoDB
        coding_questions = []
        if coding_question_ids:
            try:
                db = get_mongo_db()
                collection = db["coding_questions"]
                
                # Convert IDs to appropriate types for MongoDB query
                # MongoDB _id can be ObjectId, string, or integer
                query_ids = []
                for qid in coding_question_ids:
                    if qid:
                        # Try integer first (MongoDB uses _id: 2, not "_id": "2")
                        try:
                            query_ids.append(int(qid))
                        except (ValueError, TypeError):
                            query_ids.append(qid)  # Keep as string
                
                logger.info(f"Querying MongoDB for coding questions with IDs: {query_ids}")
                
                # Find by _id (which can be int or string)
                mongo_questions = list(collection.find({"_id": {"$in": query_ids}}))
                logger.info(f"Found {len(mongo_questions)} coding questions from MongoDB")
                
                for q in mongo_questions:
                    qid = str(q.get("_id"))
                    coding_questions.append({
                        "question_id": qid,
                        "title": q.get("title", ""),
                        "description": q.get("description", ""),
                        "difficulty": q.get("difficulty", "Easy"),
                        "language": q.get("language", "python"),
                        "marks": coding_marks_map.get(qid, 10),
                        "sample_input": q.get("sample input", q.get("sample_input", "")),
                        "sample_output": q.get("sample output", q.get("sample_output", "")),
                        "test_cases": q.get("test_cases", []),
                        "constraints": q.get("constraints", ""),
                        "labels": q.get("label", q.get("labels", [])),
                    })
            except Exception as e:
                logger.error(f"Error fetching coding questions from MongoDB: {e}")
        
        return {
            "success": True,
            "data": {
                "test_id": str(test_row[0]),
                "test_name": test_row[1],
                "duration_minutes": test_row[2],
                "status": test_row[3],
                "mcq_questions": mcq_questions,
                "coding_questions": coding_questions,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching test questions: {e}")
        return {"success": False, "error": "Error fetching test questions"}

# ---- Answers ----
@app.get("/api/assignments/{assignment_id}/answers")
def get_assignment_answers_endpoint(assignment_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute(
            "SELECT answer_id, assignment_id, question_id, question_type, selected_option, code_submission, code_output, score FROM test_answers WHERE assignment_id = %s;",
            (assignment_id,)
        )
        rows = cur.fetchall()
        cur.close()
        conn.close()
        
        answers = [
            {
                "answer_id": str(r[0]),
                "assignment_id": str(r[1]),
                "question_id": str(r[2]),
                "question_type": r[3],
                "selected_option": r[4],
                "code_submission": r[5],
                "code_output": r[6],
                "score": r[7],
            }
            for r in rows
        ]
        
        return {"success": True, "data": answers}
    except Exception as e:
        logger.error(f"Error fetching answers: {e}")
        return {"success": False, "error": "Error fetching answers"}

# ---- Reports ----
@app.get("/api/reports")
def list_all_reports():
    """List all completed test reports for admin dashboard"""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Get all reports with candidate and test details
        cur.execute("""
            SELECT 
                cr.report_id,
                cr.candidate_id,
                cr.test_id,
                cr.total_score,
                cr.total_max,
                cr.percentage,
                cr.duration_seconds,
                cr.status,
                cr.created_at,
                u.full_name as candidate_name,
                u.email as candidate_email,
                t.test_name,
                ta.assignment_id,
                ta.started_at,
                ta.submitted_at
            FROM candidate_reports cr
            JOIN users u ON cr.candidate_id = u.user_id
            JOIN tests t ON cr.test_id = t.test_id
            LEFT JOIN test_assignments ta ON ta.candidate_id = cr.candidate_id AND ta.test_id = cr.test_id
            ORDER BY cr.created_at DESC;
        """)
        rows = cur.fetchall()
        cur.close()
        conn.close()
        
        reports = []
        for row in rows:
            reports.append({
                "report_id": str(row[0]),
                "candidate_id": str(row[1]),
                "test_id": str(row[2]),
                "total_score": row[3],
                "total_max": row[4],
                "percentage": row[5],
                "duration_seconds": row[6],
                "status": row[7],
                "created_at": row[8].isoformat() if row[8] else None,
                "candidate_name": row[9],
                "candidate_email": row[10],
                "test_name": row[11],
                "assignment_id": str(row[12]) if row[12] else None,
                "started_at": row[13].isoformat() if row[13] else None,
                "completed_at": row[14].isoformat() if row[14] else None  # This is submitted_at from DB
            })
        
        return {"success": True, "data": reports, "count": len(reports)}
    except Exception as e:
        logger.error(f"Error listing reports: {e}")
        return {"success": False, "error": f"Error listing reports: {str(e)}"}

@app.get("/api/reports/{report_id}/detail")
def get_report_detail(report_id: uuid.UUID):
    """Get detailed report with all answers for a specific report"""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Get report basic info
        cur.execute("""
            SELECT 
                cr.report_id, cr.candidate_id, cr.test_id, cr.total_score, cr.total_max, 
                cr.percentage, cr.duration_seconds, cr.status, cr.created_at,
                u.full_name as candidate_name, u.email as candidate_email,
                t.test_name
            FROM candidate_reports cr
            JOIN users u ON cr.candidate_id = u.user_id
            JOIN tests t ON cr.test_id = t.test_id
            WHERE cr.report_id = %s;
        """, (report_id,))
        report_row = cur.fetchone()
        
        if not report_row:
            raise HTTPException(status_code=404, detail="Report not found")
        
        candidate_id = report_row[1]
        test_id = report_row[2]
        
        # Get assignment info
        cur.execute("""
            SELECT assignment_id, started_at, submitted_at
            FROM test_assignments
            WHERE candidate_id = %s AND test_id = %s;
        """, (candidate_id, test_id))
        assignment_row = cur.fetchone()
        
        # Get all answers for this candidate and test
        cur.execute("""
            SELECT 
                ta.question_id, ta.question_type, ta.selected_option, ta.code, 
                ta.is_correct_mcq, ta.score, ta.submitted_at
            FROM test_answers ta
            WHERE ta.candidate_id = %s AND ta.test_id = %s;
        """, (candidate_id, test_id))
        answer_rows = cur.fetchall()
        
        # Get MCQ questions for this test with correct answers
        cur.execute("""
            SELECT 
                tq.question_id::text, tq.marks, m.question_text, 
                ARRAY[m.option_a, m.option_b, m.option_c, m.option_d] as options, 
                m.correct_answer, m.difficulty
            FROM test_questions tq
            JOIN mcq_questions m ON tq.question_id = m.question_id::text
            WHERE tq.test_id = %s AND tq.question_type = 'multiple_choice';
        """, (test_id,))
        mcq_questions = cur.fetchall()
        
        # Get coding questions for this test
        cur.execute("""
            SELECT 
                tq.question_id::text, tq.marks, tq.question_type
            FROM test_questions tq
            WHERE tq.test_id = %s AND tq.question_type = 'coding';
        """, (test_id,))
        coding_questions = cur.fetchall()
        
        cur.close()
        conn.close()
        
        # Build MCQ results
        mcq_results = []
        mcq_correct_count = 0
        mcq_total_marks = 0
        mcq_obtained_marks = 0
        
        for mcq in mcq_questions:
            mcq_id = mcq[0]
            marks = mcq[1]
            question_text = mcq[2]
            options = mcq[3]
            correct_answer = mcq[4]
            difficulty = mcq[5]
            mcq_total_marks += marks
            
            # Find the answer for this question
            answer = next((a for a in answer_rows if str(a[0]) == mcq_id), None)
            selected = answer[2] if answer else None
            is_correct = answer[4] if answer else False
            obtained = answer[5] if answer else 0
            
            if is_correct:
                mcq_correct_count += 1
            mcq_obtained_marks += (obtained or 0)
            
            # Convert correct_answer letter to index for frontend (A=0, B=1, etc.)
            correct_index = ord(correct_answer) - ord('A') if correct_answer else 0
            selected_index = ord(selected) - ord('A') if selected else None
            
            mcq_results.append({
                "question_id": mcq_id,
                "question": question_text,
                "options": options,
                "correct_answer": correct_index,
                "selected_answer": selected_index,
                "is_correct": is_correct,
                "marks": marks,
                "marks_obtained": obtained or 0,
                "difficulty": difficulty
            })
        
        # Build coding results
        coding_results = []
        coding_total_marks = 0
        coding_obtained_marks = 0
        
        for coding in coding_questions:
            coding_id = coding[0]
            marks = coding[1]
            coding_total_marks += marks
            
            # Find the answer for this question
            answer = next((a for a in answer_rows if str(a[0]) == coding_id), None)
            code_answer = answer[3] if answer else None
            obtained = answer[5] if answer else 0
            coding_obtained_marks += (obtained or 0)
            
            coding_results.append({
                "question_id": coding_id,
                "code_submitted": code_answer,
                "marks": marks,
                "marks_obtained": obtained or 0
            })
        
        return {
            "success": True,
            "data": {
                "report_id": str(report_row[0]),
                "candidate_id": str(candidate_id),
                "candidate_name": report_row[9],
                "candidate_email": report_row[10],
                "test_id": str(test_id),
                "test_name": report_row[11],
                "total_score": report_row[3],
                "total_max": report_row[4],
                "percentage": report_row[5],
                "duration_seconds": report_row[6],
                "status": report_row[7],
                "created_at": report_row[8].isoformat() if report_row[8] else None,
                "started_at": assignment_row[1].isoformat() if assignment_row and assignment_row[1] else None,
                "completed_at": assignment_row[2].isoformat() if assignment_row and assignment_row[2] else None,
                "mcq_summary": {
                    "total_questions": len(mcq_results),
                    "correct_answers": mcq_correct_count,
                    "total_marks": mcq_total_marks,
                    "obtained_marks": mcq_obtained_marks
                },
                "coding_summary": {
                    "total_questions": len(coding_results),
                    "total_marks": coding_total_marks,
                    "obtained_marks": coding_obtained_marks
                },
                "mcq_results": mcq_results,
                "coding_results": coding_results
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting report detail: {e}")
        return {"success": False, "error": f"Error getting report detail: {str(e)}"}

@app.get("/api/reports/{report_id}/download")
def download_report(report_id: uuid.UUID, format: str = "json"):
    """Download report in JSON or CSV format"""
    try:
        # Get the detailed report
        detail_response = get_report_detail(report_id)
        if not detail_response.get("success"):
            raise HTTPException(status_code=404, detail="Report not found")
        
        report_data = detail_response["data"]
        
        if format.lower() == "pdf":
            import os
            import sys
            from datetime import datetime
            
            # Add the report generator path
            report_gen_path = os.path.join(os.path.dirname(__file__), '..', 'swarang', 'online_test_report_dashboard', 'backend')
            if report_gen_path not in sys.path:
                sys.path.insert(0, report_gen_path)
            
            try:
                from report_generator import generate_pdf_report
            except ImportError:
                # Fallback: generate a simple PDF manually
                logger.warning("report_generator not found, using fallback")
                from fastapi.responses import Response
                return Response(
                    content=f"PDF generation requires reportlab. Report ID: {report_id}",
                    media_type="text/plain",
                    headers={"Content-Disposition": f"attachment; filename=report_{report_id}.txt"}
                )
            
            # Prepare data for PDF generator
            pdf_data = {
                "candidate": {
                    "name": report_data.get("candidate_name", ""),
                    "email": report_data.get("candidate_email", ""),
                    "id": report_data.get("candidate_id", ""),
                    "exam": report_data.get("test_name", ""),
                    "date": report_data.get("completed_at", "")[:10] if report_data.get("completed_at") else "",
                    "duration": f"{report_data.get('duration_seconds', 0) // 60} minutes" if report_data.get('duration_seconds') else "N/A"
                },
                "mcq": {
                    "marks_obtained": report_data.get("mcq_summary", {}).get("obtained_marks", 0),
                    "max_marks": report_data.get("mcq_summary", {}).get("total_marks", 0),
                    "questions": [
                        {
                            "question": mcq.get("question", ""),
                            "given_answer": chr(65 + mcq["selected_answer"]) if mcq.get("selected_answer") is not None else "",
                            "correct_answer": chr(65 + mcq["correct_answer"]) if mcq.get("correct_answer") is not None else "",
                            "is_correct": mcq.get("is_correct", False),
                            "options": mcq.get("options", [])
                        }
                        for mcq in report_data.get("mcq_results", [])
                    ]
                },
                "coding": {
                    "marks_obtained": report_data.get("coding_summary", {}).get("obtained_marks", 0),
                    "max_marks": report_data.get("coding_summary", {}).get("total_marks", 0),
                    "questions": [
                        {
                            "title": f"Problem {i+1}",
                            "given_answer": coding.get("code_submitted", ""),
                            "marks_obtained": coding.get("marks_obtained", 0),
                            "max_marks": coding.get("marks", 0)
                        }
                        for i, coding in enumerate(report_data.get("coding_results", []))
                    ]
                },
                "include_proctoring": False
            }
            
            # Generate PDF
            os.makedirs("reports", exist_ok=True)
            pdf_path = f"reports/report_{report_id}.pdf"
            generate_pdf_report(pdf_data, pdf_path)
            
            from fastapi.responses import FileResponse
            return FileResponse(
                pdf_path,
                media_type="application/pdf",
                filename=f"{report_data.get('candidate_name', 'report')}_{report_data.get('test_name', 'assessment')}.pdf"
            )
        
        elif format.lower() == "csv":
            import csv
            import io
            
            output = io.StringIO()
            
            # Write summary
            output.write("Assessment Report\n")
            output.write(f"Candidate,{report_data['candidate_name']}\n")
            output.write(f"Email,{report_data['candidate_email']}\n")
            output.write(f"Test,{report_data['test_name']}\n")
            output.write(f"Overall Score,{report_data['percentage']}%\n")
            output.write(f"Completed,{report_data['completed_at']}\n\n")
            
            # MCQ Results
            output.write("MCQ Results\n")
            output.write("Question,Selected,Correct,Result,Marks\n")
            for mcq in report_data['mcq_results']:
                output.write(f"\"{mcq['question']}\",{mcq['selected_answer']},{mcq['correct_answer']},{'Correct' if mcq['is_correct'] else 'Incorrect'},{mcq['marks_obtained']}/{mcq['marks']}\n")
            
            output.write("\n")
            output.write(f"MCQ Total,{report_data['mcq_summary']['obtained_marks']}/{report_data['mcq_summary']['total_marks']}\n\n")
            
            # Coding Results
            output.write("Coding Results\n")
            output.write("Question ID,Marks Obtained,Total Marks\n")
            for coding in report_data['coding_results']:
                output.write(f"{coding['question_id']},{coding['marks_obtained']},{coding['marks']}\n")
            
            output.write(f"Coding Total,{report_data['coding_summary']['obtained_marks']}/{report_data['coding_summary']['total_marks']}\n")
            
            from fastapi.responses import Response
            return Response(
                content=output.getvalue(),
                media_type="text/csv",
                headers={"Content-Disposition": f"attachment; filename=report_{report_id}.csv"}
            )
        
        # Default: return JSON
        from fastapi.responses import Response
        import json
        return Response(
            content=json.dumps(report_data, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename=report_{report_id}.json"}
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error downloading report: {e}")
        return {"success": False, "error": f"Error downloading report: {str(e)}"}

@app.post("/api/reports/{assignment_id}/generate")
def generate_report_endpoint(assignment_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Get assignment info
        cur.execute(
            "SELECT test_id, candidate_id, started_at, submitted_at FROM test_assignments WHERE assignment_id = %s;",
            (assignment_id,)
        )
        assign_row = cur.fetchone()
        if not assign_row:
            raise HTTPException(status_code=404, detail="Assignment not found")
        
        test_id, candidate_id, started_at, submitted_at = assign_row
        
        # Get test info
        cur.execute("SELECT test_name FROM tests WHERE test_id = %s;", (test_id,))
        test_row = cur.fetchone()
        test_name = test_row[0] if test_row else "Unknown Test"
        
        # Calculate duration
        duration_seconds = 0
        if started_at and submitted_at:
            duration_seconds = int((submitted_at - started_at).total_seconds())
        
        # Get all answers for assignment
        cur.execute(
            "SELECT COUNT(*), SUM(CASE WHEN is_correct_mcq THEN 1 ELSE 0 END), SUM(score) FROM test_answers WHERE assignment_id = %s;",
            (assignment_id,)
        )
        answer_row = cur.fetchone()
        total_answers = answer_row[0] or 0
        correct_answers = answer_row[1] or 0
        total_score = answer_row[2] or 0
        
        percentage = (total_score / max(total_answers, 1)) * 100 if total_answers > 0 else 0
        
        # Create report record
        report_id = uuid.uuid4()
        cur.execute("""
            INSERT INTO candidate_reports (report_id, candidate_id, test_id, total_score, total_max, percentage, duration_seconds, status, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
            RETURNING report_id;
        """, (report_id, candidate_id, test_id, total_score, total_answers, percentage, duration_seconds, "completed"))
        
        conn.commit()
        cur.close()
        conn.close()
        
        return {
            "success": True,
            "data": {
                "report_id": str(report_id),
                "assignment_id": str(assignment_id),
                "test_name": test_name,
                "total_score": total_score,
                "total_answers": total_answers,
                "correct_answers": correct_answers,
                "percentage": percentage,
                "duration_seconds": duration_seconds,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating report: {e}")
        return {"success": False, "error": f"Error generating report: {str(e)}"}

@app.get("/api/reports/{report_id}")
def fetch_report_endpoint(report_id: uuid.UUID):
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("""
            SELECT report_id, candidate_id, test_id, total_score, total_max, percentage, duration_seconds, status, created_at
            FROM candidate_reports
            WHERE report_id = %s;
        """, (report_id,))
        row = cur.fetchone()
        cur.close()
        conn.close()
        
        if not row:
            raise HTTPException(status_code=404, detail="Report not found")
        
        return {
            "success": True,
            "data": {
                "report_id": str(row[0]),
                "candidate_id": str(row[1]),
                "test_id": str(row[2]),
                "total_score": row[3],
                "total_max": row[4],
                "percentage": row[5],
                "duration_seconds": row[6],
                "status": row[7],
                "created_at": row[8].isoformat() if row[8] else None,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching report: {e}")
        return {"success": False, "error": "Error fetching report"}

# ============================================================================
# QUESTION ENDPOINTS (MCQ & Coding Questions from Databases)
# ============================================================================

@app.get("/api/questions/mcq")
def get_all_mcq_questions(limit: int = 100, offset: int = 0, difficulty: str = None, language: str = None):
    """
    Fetch MCQ questions from PostgreSQL
    Optional filters: difficulty (Easy, Medium, Hard), language
    Portal: Admin & Test Setting
    """
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        query = "SELECT * FROM mcq_questions WHERE 1=1"
        params = []
        
        if difficulty:
            query += " AND difficulty = %s"
            params.append(difficulty)
        
        if language:
            query += " AND language = %s"
            params.append(language)
        
        query += f" LIMIT {limit} OFFSET {offset}"
        
        cur.execute(query, params)
        rows = cur.fetchall()
        cur.close()
        conn.close()
        
        questions = [
            {
                "question_id": str(row[0]),
                "question_text": row[1],
                "options": {"A": row[2], "B": row[3], "C": row[4], "D": row[5]},
                "correct_answer": row[6],
                "difficulty": row[7],
                "language": row[8]
            }
            for row in rows
        ]
        
        return {"success": True, "data": {"questions": questions, "total": len(questions)}}
    except Exception as e:
        logger.error(f"Error fetching MCQ questions: {e}")
        return {"success": False, "error": str(e)}

@app.get("/api/questions/coding")
def get_all_coding_questions(limit: int = 100, offset: int = 0):
    """
    Fetch Coding questions from MongoDB
    Portal: Admin & Test Setting
    """
    try:
        try:
            db = get_mongo_db()
            coding_collection = db["coding_questions"]
            
            # Get total count
            total = coding_collection.count_documents({})
            
            # Fetch with limit and offset
            questions = list(coding_collection.find({}, {"_id": 1, "title": 1, "description": 1, "difficulty": 1, "language": 1, "sample_input": 1, "sample_output": 1, "constraints": 1, "labels": 1})
                            .skip(offset)
                            .limit(limit))
            
            # Convert ObjectId to string
            for q in questions:
                q["_id"] = str(q.get("_id", ""))
            
            return {"success": True, "data": {"questions": questions, "total": total}}
        except Exception as e:
            logger.warning(f"MongoDB not available, returning empty: {e}")
            return {"success": True, "data": {"questions": [], "total": 0, "warning": "MongoDB not available"}}
    except Exception as e:
        logger.error(f"Error fetching coding questions: {e}")
        return {"success": False, "error": str(e)}

@app.get("/api/questions/mcq/{question_id}")
def get_mcq_question(question_id: str):
    """Get a specific MCQ question"""
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT * FROM mcq_questions WHERE question_id = %s", (question_id,))
        row = cur.fetchone()
        cur.close()
        conn.close()
        
        if not row:
            raise HTTPException(status_code=404, detail="Question not found")
        
        question = {
            "question_id": str(row[0]),
            "question_text": row[1],
            "options": {"A": row[2], "B": row[3], "C": row[4], "D": row[5]},
            "correct_answer": row[6],
            "difficulty": row[7],
            "language": row[8]
        }
        
        return {"success": True, "data": question}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching MCQ question: {e}")
        return {"success": False, "error": str(e)}

@app.get("/api/questions/coding/{question_id}")
def get_coding_question(question_id: str):
    """Get a specific Coding question from MongoDB"""
    try:
        from bson import ObjectId
        
        db = get_mongo_db()
        coding_collection = db["coding_questions"]
        
        # Try as ObjectId first, then as string
        try:
            question = coding_collection.find_one({"_id": ObjectId(question_id)})
        except:
            question = coding_collection.find_one({"_id": question_id})
        
        if not question:
            raise HTTPException(status_code=404, detail="Question not found")
        
        question["_id"] = str(question.get("_id", ""))
        
        return {"success": True, "data": question}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching coding question: {e}")
        return {"success": False, "error": str(e)}

# ============================================================================
# TOKEN MANAGEMENT ENDPOINTS (Portal: Admin & Test Setting)
# ============================================================================

class GenerateTokenRequest(BaseModel):
    test_id: str
    candidate_email: str

@app.post("/api/admin/tokens/generate", status_code=201)
def generate_candidate_token(request: GenerateTokenRequest):
    """
    Admin endpoint to generate a secure token for a candidate to access a specific test
    Portal: Admin & Test Setting
    """
    try:
        conn = get_db_connection()
        if CandidateTokenManager:
            token_manager = CandidateTokenManager(conn)
            result = token_manager.generate_token(request.test_id, request.candidate_email)
            return {"success": True, "data": result}
        else:
            raise HTTPException(status_code=500, detail="Token service not available")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating token: {e}")
        return {"success": False, "error": str(e)}

@app.get("/api/admin/tests/{test_id}/tokens")
def get_test_tokens(test_id: str):
    """
    Admin endpoint to view all active tokens for a test
    Portal: Admin & Test Setting
    """
    try:
        conn = get_db_connection()
        if CandidateTokenManager:
            token_manager = CandidateTokenManager(conn)
            tokens = token_manager.get_active_tokens(test_id)
            return {"success": True, "data": {"tokens": tokens}}
        else:
            raise HTTPException(status_code=500, detail="Token service not available")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching tokens: {e}")
        return {"success": False, "error": str(e)}

@app.post("/api/admin/tokens/revoke")
def revoke_candidate_token(token: str):
    """
    Admin endpoint to revoke a candidate token
    Portal: Admin & Test Setting
    """
    try:
        conn = get_db_connection()
        if CandidateTokenManager:
            token_manager = CandidateTokenManager(conn)
            success = token_manager.revoke_token(token)
            if success:
                return {"success": True, "data": {"message": "Token revoked"}}
            else:
                return {"success": False, "error": "Token not found"}
        else:
            raise HTTPException(status_code=500, detail="Token service not available")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error revoking token: {e}")
        return {"success": False, "error": str(e)}


# ============================================================================
# CANDIDATE REGISTRATION & TOKEN-BASED LOGIN (Portal: Candidate Exam)
# ============================================================================

class CandidateRegistrationRequest(BaseModel):
    full_name: str
    email: str

@app.post("/api/candidates/register", status_code=201)
def register_candidate(request: CandidateRegistrationRequest):
    """
    Register a new candidate with name and email
    Returns user_id and generates a login token
    """
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        
        # Check if candidate with email already exists
        cur.execute("SELECT user_id FROM users WHERE email = %s AND role = 'candidate'", (request.email.lower(),))
        existing = cur.fetchone()
        
        if existing:
            user_id = str(existing[0])
        else:
            # Create new candidate user with empty password
            user_id = str(uuid.uuid4())
            cur.execute(
                "INSERT INTO users (user_id, email, full_name, password_hash, role, is_active) VALUES (%s, %s, %s, %s, 'candidate', true)",
                (user_id, request.email.lower(), request.full_name, "")
            )
            conn.commit()
        
        cur.close()
        conn.close()
        
        # Generate JWT token for this candidate
        token = generate_jwt_token(user_id, request.email.lower())
        
        return {
            "success": True,
            "data": {
                "candidate_id": user_id,
                "token": token,
                "full_name": request.full_name,
                "email": request.email.lower()
            }
        }
            
    except Exception as e:
        logger.error(f"Error registering candidate: {e}")
        raise HTTPException(status_code=500, detail=f"Error registering candidate: {str(e)}")

class CandidateTokenLoginRequest(BaseModel):
    token: str
    candidate_email: str

@app.post("/api/candidate/token-login", status_code=200)
def candidate_token_login(request: CandidateTokenLoginRequest):
    """
    Candidate endpoint to log in using a generated token
    Portal: Candidate Exam
    No password required - token acts as both authentication and authorization
    """
    try:
        conn = get_db_connection()
        if CandidateTokenManager:
            token_manager = CandidateTokenManager(conn)
            token_info = token_manager.validate_token(request.token)
            
            if not token_info:
                raise HTTPException(status_code=401, detail="Invalid or expired token")
            
            # Verify email matches
            if token_info['candidate_email'].lower() != request.candidate_email.lower():
                raise HTTPException(status_code=401, detail="Email does not match token")
            
            # Generate session token
            session_token = generate_jwt_token(
                token_info['candidate_id'],
                token_info['candidate_email']
            )
            
            return {
                "success": True,
                "data": {
                    "token": session_token,
                    "user": {
                        "user_id": token_info['candidate_id'],
                        "email": token_info['candidate_email'],
                        "role": "candidate",
                        "test_id": token_info['test_id']
                    },
                    "expires_at": token_info['expires_at']
                }
            }
        else:
            raise HTTPException(status_code=500, detail="Token service not available")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in token login: {e}")
        return {"success": False, "error": "Login failed"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
