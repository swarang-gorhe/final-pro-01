"""
Token-Based Candidate Access System
====================================
Allows admins to generate secure tokens for candidates to access exams
without needing separate credentials.
"""

import uuid
import hashlib
import secrets
from datetime import datetime, timedelta
import psycopg
from typing import Optional, Dict, Tuple
import logging

logger = logging.getLogger(__name__)

class CandidateTokenManager:
    """Manages candidate access tokens for exam access"""
    
    def __init__(self, db_connection):
        self.db = db_connection
        
    def generate_token(self, test_id: str, candidate_email: str) -> Dict:
        """
        Generate a secure token for a candidate to access a specific test
        
        Args:
            test_id: UUID of the test
            candidate_email: Email of the candidate
            
        Returns:
            Dict with token and metadata
        """
        try:
            cur = self.db.cursor()
            
            # Get or create candidate user
            cur.execute("SELECT user_id FROM users WHERE email = %s;", (candidate_email,))
            result = cur.fetchone()
            if result:
                candidate_id = result[0]
            else:
                candidate_id = uuid.uuid4()
                # Generate a dummy password hash for candidates (they use token login)
                dummy_password_hash = hashlib.sha256(secrets.token_bytes(32)).hexdigest()
                cur.execute(
                    "INSERT INTO users (user_id, email, password_hash, full_name, role) VALUES (%s, %s, %s, %s, %s);",
                    (candidate_id, candidate_email, dummy_password_hash, candidate_email.split('@')[0], 'candidate')
                )
                self.db.commit()
            
            # Generate secure token (32 random bytes, base64-like)
            token_bytes = secrets.token_bytes(32)
            token_string = ''.join(f'{b:02x}' for b in token_bytes)
            token_hash = hashlib.sha256(token_string.encode()).hexdigest()
            
            # Store token in database
            exam_token_id = uuid.uuid4()
            expiry_time = datetime.utcnow() + timedelta(hours=24)  # Token valid for 24 hours
            
            # Check if token table exists, if not create it
            try:
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS candidate_tokens (
                        token_id UUID PRIMARY KEY,
                        token_hash VARCHAR(64) NOT NULL UNIQUE,
                        test_id UUID NOT NULL REFERENCES tests(test_id),
                        candidate_id UUID NOT NULL REFERENCES users(user_id),
                        candidate_email VARCHAR(255) NOT NULL,
                        is_used BOOLEAN DEFAULT FALSE,
                        used_at TIMESTAMP,
                        expires_at TIMESTAMP NOT NULL,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                """)
                self.db.commit()
            except Exception as e:
                logger.debug(f"Token table might already exist: {e}")
            
            # Insert token record
            cur.execute("""
                INSERT INTO candidate_tokens 
                (token_id, token_hash, test_id, candidate_id, candidate_email, expires_at)
                VALUES (%s, %s, %s, %s, %s, %s);
            """, (exam_token_id, token_hash, test_id, candidate_id, candidate_email, expiry_time))
            
            # Auto-create assignment for the candidate if not exists
            cur.execute("""
                SELECT assignment_id FROM test_assignments 
                WHERE test_id = %s AND candidate_id = %s;
            """, (test_id, candidate_id))
            if not cur.fetchone():
                assignment_id = uuid.uuid4()
                cur.execute("""
                    INSERT INTO test_assignments (assignment_id, test_id, candidate_id, status)
                    VALUES (%s, %s, %s, 'pending');
                """, (assignment_id, test_id, candidate_id))
            
            self.db.commit()
            cur.close()
            
            logger.info(f"Generated token for {candidate_email} to access test {test_id}")
            
            return {
                "token": token_string,
                "test_id": test_id,
                "candidate_email": candidate_email,
                "expires_at": expiry_time.isoformat(),
                "expires_in_hours": 24,
                "created_at": datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Error generating token: {e}")
            raise Exception(f"Failed to generate token: {e}")
    
    def validate_token(self, token_string: str) -> Optional[Dict]:
        """
        Validate a candidate token and return candidate info if valid
        
        Args:
            token_string: The token string provided by candidate
            
        Returns:
            Dict with candidate info and test_id if valid, None if invalid
        """
        try:
            cur = self.db.cursor()
            
            # Hash the provided token
            token_hash = hashlib.sha256(token_string.encode()).hexdigest()
            
            # Look up token
            cur.execute("""
                SELECT token_id, test_id, candidate_id, candidate_email, is_used, expires_at
                FROM candidate_tokens
                WHERE token_hash = %s;
            """, (token_hash,))
            
            result = cur.fetchone()
            if not result:
                logger.warning("Token not found or invalid")
                return None
            
            token_id, test_id, candidate_id, candidate_email, is_used, expires_at = result
            
            # Check if token has expired
            if datetime.utcnow() > expires_at:
                logger.warning(f"Token expired for {candidate_email}")
                return None
            
            # Check if token was already used
            if is_used:
                logger.warning(f"Token already used for {candidate_email}")
                # Still allow access but note it was pre-used
            
            # Mark token as used
            cur.execute("""
                UPDATE candidate_tokens
                SET is_used = TRUE, used_at = CURRENT_TIMESTAMP
                WHERE token_id = %s;
            """, (token_id,))
            self.db.commit()
            cur.close()
            
            return {
                "candidate_id": str(candidate_id),
                "candidate_email": candidate_email,
                "test_id": str(test_id),
                "is_valid": True,
                "expires_at": expires_at.isoformat()
            }
            
        except Exception as e:
            logger.error(f"Error validating token: {e}")
            return None
    
    def get_active_tokens(self, test_id: str) -> list:
        """Get all active (unused and unexpired) tokens for a test"""
        try:
            cur = self.db.cursor()
            cur.execute("""
                SELECT token_id, candidate_email, is_used, expires_at, created_at
                FROM candidate_tokens
                WHERE test_id = %s AND is_used = FALSE AND expires_at > CURRENT_TIMESTAMP
                ORDER BY created_at DESC;
            """, (test_id,))
            
            rows = cur.fetchall()
            cur.close()
            
            return [
                {
                    "token_id": str(row[0]),
                    "candidate_email": row[1],
                    "is_used": row[2],
                    "expires_at": row[3].isoformat(),
                    "created_at": row[4].isoformat()
                }
                for row in rows
            ]
        except Exception as e:
            logger.error(f"Error fetching active tokens: {e}")
            return []
    
    def revoke_token(self, token_string: str) -> bool:
        """Revoke a token so it can't be used"""
        try:
            cur = self.db.cursor()
            token_hash = hashlib.sha256(token_string.encode()).hexdigest()
            
            cur.execute("""
                DELETE FROM candidate_tokens
                WHERE token_hash = %s;
            """, (token_hash,))
            
            deleted = cur.rowcount
            self.db.commit()
            cur.close()
            
            return deleted > 0
        except Exception as e:
            logger.error(f"Error revoking token: {e}")
            return False

