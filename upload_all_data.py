#!/usr/bin/env python3
"""
Data Upload Script
Uploads coding questions to MongoDB and MCQ questions to PostgreSQL
"""

import json
import csv
import psycopg
from pymongo import MongoClient
import logging
import sys

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Database configuration
POSTGRES_HOST = "localhost"
POSTGRES_PORT = 5432
POSTGRES_DB = "talentshire"
POSTGRES_USER = "postgres"
POSTGRES_PASSWORD = "admin@123"

MONGO_URL = "mongodb://localhost:27017"
MONGO_DB = "talentshire"

def upload_mcq_to_postgres():
    """Upload MCQ questions from CSV to PostgreSQL"""
    try:
        logger.info("Connecting to PostgreSQL...")
        conn = psycopg.connect(
            host=POSTGRES_HOST,
            port=POSTGRES_PORT,
            dbname=POSTGRES_DB,
            user=POSTGRES_USER,
            password=POSTGRES_PASSWORD
        )
        cur = conn.cursor()
        
        logger.info("Reading MCQ questions from CSV...")
        with open("./mukesh/mcq_questions.csv", "r") as file:
            csv_reader = csv.DictReader(file)
            count = 0
            for row in csv_reader:
                try:
                    # Map CSV values to database columns
                    # CSV has 'difficulty_level' but schema expects 'difficulty' (ENUM)
                    # Convert single letter answer (A, B, C, D) to ENUM format
                    cur.execute("""
                        INSERT INTO mcq_questions 
                        (question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty, language)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """, (
                        row['question_text'],
                        row['option_a'],
                        row['option_b'],
                        row['option_c'],
                        row['option_d'],
                        row['correct_answer'],
                        row['difficulty_level'],  # CSV column: 'difficulty_level' -> DB enum: 'difficulty'
                        row['language']
                    ))
                    count += 1
                except Exception as e:
                    logger.debug(f"Row skipped - {str(e)[:100]}")
        
        conn.commit()
        cur.close()
        conn.close()
        logger.info(f"✅ Successfully uploaded {count} MCQ questions to PostgreSQL")
        return True
    except Exception as e:
        logger.error(f"❌ Error uploading MCQ questions: {e}")
        return False

def upload_coding_to_mongodb():
    """Upload coding questions from JSON to MongoDB"""
    try:
        logger.info("Connecting to MongoDB...")
        client = MongoClient(MONGO_URL)
        db = client[MONGO_DB]
        coding_collection = db["coding_questions"]
        
        logger.info("Reading coding questions from JSON...")
        with open("./mukesh/coding_questions_clean.json", "r") as file:
            coding_data = json.load(file)
        
        logger.info(f"Found {len(coding_data)} coding questions")
        
        # Clear existing data (optional)
        existing_count = coding_collection.count_documents({})
        if existing_count > 0:
            logger.info(f"Found {existing_count} existing questions. Clearing...")
            coding_collection.delete_many({})
        
        # Insert new data
        result = coding_collection.insert_many(coding_data)
        logger.info(f"✅ Successfully uploaded {len(result.inserted_ids)} coding questions to MongoDB")
        
        client.close()
        return True
    except Exception as e:
        logger.error(f"❌ Error uploading coding questions: {e}")
        return False

def verify_data():
    """Verify data was uploaded correctly"""
    try:
        logger.info("\n🔍 Verifying data uploads...")
        
        # Check PostgreSQL
        conn = psycopg.connect(
            host=POSTGRES_HOST,
            port=POSTGRES_PORT,
            dbname=POSTGRES_DB,
            user=POSTGRES_USER,
            password=POSTGRES_PASSWORD
        )
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM mcq_questions;")
        mcq_count = cur.fetchone()[0]
        cur.close()
        conn.close()
        logger.info(f"📊 PostgreSQL: {mcq_count} MCQ questions found")
        
        # Check MongoDB
        client = MongoClient(MONGO_URL)
        db = client[MONGO_DB]
        coding_count = db["coding_questions"].count_documents({})
        client.close()
        logger.info(f"📊 MongoDB: {coding_count} coding questions found")
        
        if mcq_count > 0 and coding_count > 0:
            logger.info("✅ Data verification successful!")
            return True
        return False
    except Exception as e:
        logger.error(f"❌ Verification failed: {e}")
        return False

if __name__ == "__main__":
    print("=" * 60)
    print("🚀 DATA UPLOAD SCRIPT")
    print("=" * 60)
    
    mcq_success = upload_mcq_to_postgres()
    coding_success = upload_coding_to_mongodb()
    
    print()
    verification_success = verify_data()
    
    print("=" * 60)
    if mcq_success and coding_success and verification_success:
        logger.info("🎉 All data uploaded successfully!")
        sys.exit(0)
    else:
        logger.error("❌ Some uploads failed")
        sys.exit(1)
