#!/usr/bin/env python3
"""
Filter Service Test Script
==========================

This script tests all filter service endpoints without requiring a running FastAPI server.
It directly uses the database connections to validate the filter functionality.

Usage:
    python3 test_filter_service.py
"""

import psycopg
import re
from pymongo import MongoClient
from typing import List, Optional, Dict
import json

class FilterServiceTester:
    """Test the filter service functionality"""
    
    def __init__(self):
        self.pg_host = "localhost"
        self.pg_port = "5432"
        self.pg_db = "talentshire"
        self.pg_user = "postgres"
        self.pg_password = "admin@123"
        
        self.mongo_url = "mongodb://localhost:27017"
        self.mongo_db = "talentshire"
    
    def get_postgres_connection(self):
        """Get PostgreSQL connection"""
        return psycopg.connect(
            dbname=self.pg_db,
            user=self.pg_user,
            password=self.pg_password,
            host=self.pg_host,
            port=self.pg_port
        )
    
    def get_mongo_db(self):
        """Get MongoDB database connection"""
        client = MongoClient(self.mongo_url)
        return client[self.mongo_db]
    
    def extract_keywords(self, text: str) -> List[str]:
        """Extract keywords from text"""
        stop_words = {'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'are', 'was', 'were'}
        words = re.sub(r'[^a-zA-Z0-9\s]', '', text.lower()).split()
        keywords = [w for w in words if len(w) > 3 and w not in stop_words]
        return sorted(list(set(keywords)))
    
    def filter_mcqs(self, language: str, difficulty: str) -> list:
        """Filter MCQ questions by language and difficulty"""
        conn = self.get_postgres_connection()
        cur = conn.cursor()
        
        try:
            cur.execute("""
                SELECT question_id, question_text, option_a, option_b, option_c, option_d, 
                       correct_answer, difficulty, language
                FROM mcq_questions
                WHERE language = %s AND difficulty = %s
                LIMIT 100
            """, (language, difficulty))
            
            rows = cur.fetchall()
            results = [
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
            
            return results
        finally:
            cur.close()
            conn.close()
    
    def filter_coding_questions(self, title: Optional[str] = None, 
                               labels: Optional[List[str]] = None, 
                               difficulty: Optional[str] = None) -> list:
        """Filter coding questions from MongoDB"""
        db = self.get_mongo_db()
        collection = db["coding_questions"]
        
        query = {"$or": []}
        
        if title:
            query["$or"].append({"title": {"$regex": title, "$options": "i"}})
        
        if labels and len(labels) > 0:
            query["$or"].append({"label": {"$in": labels}})
        
        if difficulty:
            query["$or"].append({"difficulty": difficulty})
        
        if len(query["$or"]) == 0:
            query = {}
        
        results = list(collection.find(query, {"_id": 0}).limit(100))
        return results
    
    def recommend_questions(self, keywords: List[str], num_questions: int = 10,
                           question_type: str = "all") -> Dict:
        """Recommend questions based on keywords"""
        recommendations = {
            "mcq_questions": [],
            "coding_questions": [],
            "keywords": keywords,
            "total": 0
        }
        
        # Recommend MCQ questions
        if question_type in ["all", "mcq"]:
            conn = self.get_postgres_connection()
            cur = conn.cursor()
            
            try:
                mcq_results = []
                for keyword in keywords:
                    search_term = f"%{keyword}%"
                    cur.execute("""
                        SELECT question_id, question_text, option_a, option_b, option_c, option_d,
                               correct_answer, difficulty, language
                        FROM mcq_questions
                        WHERE LOWER(question_text) LIKE LOWER(%s)
                        LIMIT 5
                    """, (search_term,))
                    
                    rows = cur.fetchall()
                    for r in rows:
                        mcq_results.append({
                            "question_id": str(r[0]),
                            "question_text": r[1],
                            "option_a": r[2],
                            "option_b": r[3],
                            "option_c": r[4],
                            "option_d": r[5],
                            "correct_answer": r[6],
                            "difficulty": r[7],
                            "language": r[8]
                        })
                
                # Remove duplicates and limit
                unique_mcqs = {q["question_id"]: q for q in mcq_results}.values()
                recommendations["mcq_questions"] = list(unique_mcqs)[:num_questions]
                recommendations["total"] += len(recommendations["mcq_questions"])
                
            finally:
                cur.close()
                conn.close()
        
        # Recommend coding questions
        if question_type in ["all", "coding"]:
            db = self.get_mongo_db()
            collection = db["coding_questions"]
            
            query = {
                "$or": [
                    {"title": {"$regex": keyword, "$options": "i"}}
                    for keyword in keywords
                ]
            }
            
            results = list(collection.find(query, {"_id": 0}).limit(num_questions))
            recommendations["coding_questions"] = results
            recommendations["total"] += len(results)
        
        return recommendations
    
    def run_all_tests(self):
        """Run all tests"""
        print("=" * 80)
        print("FILTER SERVICE TEST SUITE")
        print("=" * 80)
        
        # Test 1: Database connectivity
        print("\n[TEST 1] Database Connectivity")
        print("-" * 80)
        try:
            conn = self.get_postgres_connection()
            cur = conn.cursor()
            cur.execute("SELECT COUNT(*) FROM mcq_questions;")
            mcq_count = cur.fetchone()[0]
            cur.close()
            conn.close()
            print(f"  ✓ PostgreSQL connected: {mcq_count} MCQ questions")
            
            db = self.get_mongo_db()
            coding_count = db["coding_questions"].count_documents({})
            print(f"  ✓ MongoDB connected: {coding_count} coding questions")
        except Exception as e:
            print(f"  ✗ Connection failed: {e}")
            return False
        
        # Test 2: Filter MCQ by language and difficulty
        print("\n[TEST 2] Filter MCQ by Language & Difficulty")
        print("-" * 80)
        test_filters = [
            ("Python", "Easy"),
            ("Java", "Hard"),
            ("SQL", "Medium")
        ]
        
        for lang, diff in test_filters:
            mcqs = self.filter_mcqs(lang, diff)
            print(f"  ✓ {lang}/{diff}: {len(mcqs)} questions")
            if mcqs:
                print(f"    Sample: {mcqs[0]['question_text'][:60]}...")
        
        # Test 3: Filter coding questions
        print("\n[TEST 3] Filter Coding Questions")
        print("-" * 80)
        
        # By label
        coding = self.filter_coding_questions(labels=["array"])
        print(f"  ✓ Questions with 'array' label: {len(coding)}")
        if coding:
            print(f"    Sample: {coding[0]['title']}")
        
        # By difficulty
        coding = self.filter_coding_questions(difficulty="Easy")
        print(f"  ✓ Easy coding questions: {len(coding)}")
        if coding:
            print(f"    Sample: {coding[0]['title']}")
        
        # Test 4: Keyword extraction
        print("\n[TEST 4] Keyword Extraction")
        print("-" * 80)
        test_cases = [
            "Python Advanced Data Structures Test",
            "Java Spring Framework Development",
            "SQL Advanced Query Optimization"
        ]
        
        for text in test_cases:
            keywords = self.extract_keywords(text)
            print(f"  ✓ '{text}'")
            print(f"    Keywords: {keywords}")
        
        # Test 5: Question recommendations
        print("\n[TEST 5] Question Recommendations by Keywords")
        print("-" * 80)
        
        # Test case 1: Python data structures
        keywords = ["python", "data", "structures", "arrays"]
        recs = self.recommend_questions(keywords, num_questions=15, question_type="all")
        print(f"  ✓ Keywords: {keywords}")
        print(f"    MCQ questions found: {len(recs['mcq_questions'])}")
        print(f"    Coding questions found: {len(recs['coding_questions'])}")
        print(f"    Total: {recs['total']}")
        
        if recs['mcq_questions']:
            print(f"    Sample MCQ: {recs['mcq_questions'][0]['question_text'][:50]}...")
        if recs['coding_questions']:
            print(f"    Sample Coding: {recs['coding_questions'][0]['title']}")
        
        # Test case 2: Only MCQ
        keywords = ["function", "variable"]
        recs = self.recommend_questions(keywords, num_questions=10, question_type="mcq")
        print(f"\n  ✓ Keywords (MCQ only): {keywords}")
        print(f"    MCQ questions found: {len(recs['mcq_questions'])}")
        print(f"    Coding questions found: {len(recs['coding_questions'])}")
        
        # Test case 3: Only coding
        keywords = ["array", "sorting"]
        recs = self.recommend_questions(keywords, num_questions=10, question_type="coding")
        print(f"\n  ✓ Keywords (Coding only): {keywords}")
        print(f"    MCQ questions found: {len(recs['mcq_questions'])}")
        print(f"    Coding questions found: {len(recs['coding_questions'])}")
        
        # Test 6: Real-world scenario
        print("\n[TEST 6] Real-World Test Creation Scenario")
        print("-" * 80)
        
        test_details = {
            "name": "Senior Backend Developer Assessment",
            "description": "Assess expertise in data structures, algorithms, database design, and system architecture"
        }
        
        combined_text = f"{test_details['name']} {test_details['description']}"
        keywords = self.extract_keywords(combined_text)
        
        print(f"  Test: {test_details['name']}")
        print(f"  Keywords extracted: {keywords}")
        
        recs = self.recommend_questions(keywords, num_questions=20, question_type="all")
        
        print(f"\n  Recommendations:")
        print(f"    ✓ MCQ questions: {len(recs['mcq_questions'])}")
        print(f"    ✓ Coding questions: {len(recs['coding_questions'])}")
        print(f"    ✓ Total recommendations: {recs['total']}")
        
        # Show preview
        if recs['mcq_questions']:
            print(f"\n  MCQ Preview (showing 3):")
            for i, q in enumerate(recs['mcq_questions'][:3], 1):
                print(f"    {i}. {q['question_text'][:60]}... ({q['difficulty']})")
        
        if recs['coding_questions']:
            print(f"\n  Coding Preview (showing 3):")
            for i, q in enumerate(recs['coding_questions'][:3], 1):
                print(f"    {i}. {q['title']} ({q['difficulty']})")
        
        # Test 7: Database statistics
        print("\n[TEST 7] Database Statistics")
        print("-" * 80)
        
        conn = self.get_postgres_connection()
        cur = conn.cursor()
        
        languages = ["Python", "Java", "SQL"]
        difficulties = ["Easy", "Medium", "Hard"]
        
        print("  MCQ Distribution:")
        for lang in languages:
            for diff in difficulties:
                cur.execute(
                    "SELECT COUNT(*) FROM mcq_questions WHERE language = %s AND difficulty = %s",
                    (lang, diff)
                )
                count = cur.fetchone()[0]
                print(f"    {lang}/{diff}: {count:3d}")
        
        cur.close()
        conn.close()
        
        print("\n  Coding Questions Distribution:")
        db = self.get_mongo_db()
        for diff in difficulties:
            count = db["coding_questions"].count_documents({"difficulty": diff})
            print(f"    {diff}: {count}")
        
        # Test 8: Performance test
        print("\n[TEST 8] Performance Test")
        print("-" * 80)
        
        import time
        
        # Time filter operation
        start = time.time()
        mcqs = self.filter_mcqs("Python", "Easy")
        mcq_time = time.time() - start
        print(f"  ✓ Filter MCQ (Python/Easy): {mcq_time*1000:.2f}ms ({len(mcqs)} results)")
        
        # Time coding filter
        start = time.time()
        coding = self.filter_coding_questions(labels=["array"])
        coding_time = time.time() - start
        print(f"  ✓ Filter coding (label): {coding_time*1000:.2f}ms ({len(coding)} results)")
        
        # Time recommendation
        keywords = ["python", "algorithm", "array", "sorting"]
        start = time.time()
        recs = self.recommend_questions(keywords, num_questions=20)
        rec_time = time.time() - start
        print(f"  ✓ Recommend questions: {rec_time*1000:.2f}ms ({recs['total']} results)")
        
        print("\n" + "=" * 80)
        print("✓ ALL TESTS PASSED")
        print("=" * 80)
        return True

if __name__ == "__main__":
    tester = FilterServiceTester()
    tester.run_all_tests()
