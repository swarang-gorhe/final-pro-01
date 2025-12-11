#!/usr/bin/env python3
"""
End-to-End Testing Script for Talentshire
Tests all 3 portals and their workflows
"""

import requests
import json
import time
from datetime import datetime
import uuid

# Configuration
API_BASE_URL = "http://localhost:8000/api"
ADMIN_EMAIL = "admin@talentshire.com"
ADMIN_PASSWORD = "admin123"
CANDIDATE_EMAIL = "test.candidate@talentshire.com"

# Color codes for output
GREEN = '\033[92m'
RED = '\033[91m'
YELLOW = '\033[93m'
BLUE = '\033[94m'
RESET = '\033[0m'

class E2ETester:
    def __init__(self):
        self.admin_token = None
        self.candidate_token = None
        self.test_id = None
        self.assignment_id = None
        self.access_token = None
        self.passed_tests = 0
        self.failed_tests = 0
        
    def log_test(self, name, status, message=""):
        """Log test result"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        if status:
            print(f"{GREEN}✓ [{timestamp}] {name}{RESET}")
            self.passed_tests += 1
        else:
            print(f"{RED}✗ [{timestamp}] {name}{RESET}")
            if message:
                print(f"  {message}")
            self.failed_tests += 1
    
    def log_section(self, title):
        """Log section header"""
        print(f"\n{BLUE}{'='*60}")
        print(f"{title.center(60)}")
        print(f"{'='*60}{RESET}\n")
    
    # =====================================================================
    # TEST SUITE 1: ADMIN PORTAL FLOWS
    # =====================================================================
    
    def test_admin_login(self):
        """Test admin login"""
        self.log_section("TEST 1: ADMIN LOGIN")
        
        try:
            response = requests.post(
                f"{API_BASE_URL}/auth/login",
                json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
                timeout=5
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success") and data.get("data", {}).get("token"):
                    self.admin_token = data["data"]["token"]
                    self.log_test("Admin login", True)
                    return True
            
            self.log_test("Admin login", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Admin login", False, str(e))
            return False
    
    def test_create_test(self):
        """Test creating a new test"""
        self.log_section("TEST 2: CREATE TEST")
        
        if not self.admin_token:
            self.log_test("Create test", False, "No admin token")
            return False
        
        try:
            test_data = {
                "test_name": f"E2E Test {datetime.now().strftime('%H:%M:%S')}",
                "description": "End-to-end testing test",
                "duration_minutes": 60,
                "status": "draft",
                "total_marks": 100,
                "passing_marks": 50
            }
            
            response = requests.post(
                f"{API_BASE_URL}/tests",
                json=test_data,
                headers={"Authorization": f"Bearer {self.admin_token}"},
                timeout=5
            )
            
            if response.status_code == 201:
                data = response.json()
                if data.get("success"):
                    self.test_id = data.get("data", {}).get("test_id")
                    self.log_test("Create test", True, f"Test ID: {self.test_id}")
                    return True
            
            self.log_test("Create test", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Create test", False, str(e))
            return False
    
    def test_get_mcq_questions(self):
        """Test fetching MCQ questions"""
        self.log_section("TEST 3: FETCH MCQ QUESTIONS")
        
        try:
            response = requests.get(
                f"{API_BASE_URL}/questions/mcq?limit=5",
                timeout=5
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    questions = data.get("data", {}).get("questions", [])
                    self.log_test("Get MCQ questions", len(questions) > 0, 
                                f"Found {len(questions)} questions")
                    return len(questions) > 0
            
            self.log_test("Get MCQ questions", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Get MCQ questions", False, str(e))
            return False
    
    def test_get_coding_questions(self):
        """Test fetching coding questions"""
        self.log_section("TEST 4: FETCH CODING QUESTIONS")
        
        try:
            response = requests.get(
                f"{API_BASE_URL}/questions/coding?limit=5",
                timeout=5
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    questions = data.get("data", {}).get("questions", [])
                    self.log_test("Get coding questions", len(questions) > 0,
                                f"Found {len(questions)} questions")
                    return len(questions) > 0
            
            self.log_test("Get coding questions", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Get coding questions", False, str(e))
            return False
    
    def test_generate_token(self):
        """Test generating candidate token"""
        self.log_section("TEST 5: GENERATE CANDIDATE TOKEN")
        
        if not self.test_id:
            self.log_test("Generate token", False, "No test ID")
            return False
        
        try:
            response = requests.post(
                f"{API_BASE_URL}/admin/tokens/generate",
                json={
                    "test_id": str(self.test_id),
                    "candidate_email": CANDIDATE_EMAIL
                },
                headers={"Authorization": f"Bearer {self.admin_token}"},
                timeout=5
            )
            
            if response.status_code == 201:
                data = response.json()
                if data.get("success"):
                    self.access_token = data.get("data", {}).get("token")
                    self.log_test("Generate token", True, f"Token generated")
                    return True
            
            self.log_test("Generate token", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Generate token", False, str(e))
            return False
    
    # =====================================================================
    # TEST SUITE 2: CANDIDATE PORTAL FLOWS
    # =====================================================================
    
    def test_candidate_token_login(self):
        """Test candidate login with token"""
        self.log_section("TEST 6: CANDIDATE TOKEN LOGIN")
        
        if not self.access_token:
            self.log_test("Candidate token login", False, "No access token")
            return False
        
        try:
            response = requests.post(
                f"{API_BASE_URL}/candidate/token-login",
                json={
                    "token": self.access_token,
                    "candidate_email": CANDIDATE_EMAIL
                },
                timeout=5
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.candidate_token = data.get("data", {}).get("token")
                    self.log_test("Candidate token login", True)
                    return True
            
            self.log_test("Candidate token login", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Candidate token login", False, str(e))
            return False
    
    def test_get_all_tests(self):
        """Test fetching all tests"""
        self.log_section("TEST 7: GET ALL TESTS")
        
        try:
            response = requests.get(
                f"{API_BASE_URL}/tests",
                timeout=5
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_test("Get all tests", True)
                    return True
            
            self.log_test("Get all tests", False, f"Status {response.status_code}")
            return False
        except Exception as e:
            self.log_test("Get all tests", False, str(e))
            return False
    
    def test_health_check(self):
        """Test health check endpoint"""
        self.log_section("TEST 8: HEALTH CHECK")
        
        try:
            response = requests.get(f"{API_BASE_URL}/../health", timeout=5)
            
            if response.status_code == 200:
                self.log_test("Health check", True)
                return True
            else:
                self.log_test("Health check", False, f"Status {response.status_code}")
                return False
        except Exception as e:
            self.log_test("Health check", False, str(e))
            return False
    
    # =====================================================================
    # TEST SUITE 3: INTEGRATION FLOWS
    # =====================================================================
    
    def test_end_to_end_workflow(self):
        """Test complete workflow"""
        self.log_section("TEST 9: COMPLETE E2E WORKFLOW")
        
        # Test admin flow
        if not self.test_admin_login():
            return False
        
        if not self.test_create_test():
            return False
        
        if not self.test_generate_token():
            return False
        
        # Test candidate flow
        if not self.test_candidate_token_login():
            return False
        
        self.log_test("End-to-end workflow", True)
        return True
    
    # =====================================================================
    # RUN ALL TESTS
    # =====================================================================
    
    def run_all(self):
        """Run all tests"""
        print(f"\n{BLUE}")
        print("=" * 60)
        print("TALENTSHIRE E2E TEST SUITE".center(60))
        print(f"Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}".center(60))
        print("=" * 60)
        print(f"{RESET}")
        
        # Run tests
        self.test_health_check()
        self.test_admin_login()
        self.test_get_mcq_questions()
        self.test_get_coding_questions()
        self.test_create_test()
        self.test_generate_token()
        self.test_candidate_token_login()
        self.test_get_all_tests()
        self.test_end_to_end_workflow()
        
        # Summary
        self.print_summary()
    
    def print_summary(self):
        """Print test summary"""
        total = self.passed_tests + self.failed_tests
        pass_rate = (self.passed_tests / total * 100) if total > 0 else 0
        
        print(f"\n{BLUE}{'='*60}")
        print("TEST SUMMARY".center(60))
        print(f"{'='*60}{RESET}\n")
        
        print(f"Total Tests: {total}")
        print(f"{GREEN}Passed: {self.passed_tests}{RESET}")
        print(f"{RED}Failed: {self.failed_tests}{RESET}")
        print(f"Pass Rate: {pass_rate:.1f}%")
        
        if self.failed_tests == 0:
            print(f"\n{GREEN}✓ ALL TESTS PASSED!{RESET}")
        else:
            print(f"\n{RED}✗ SOME TESTS FAILED{RESET}")
        
        print(f"\nCompleted: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")

def main():
    """Main test runner"""
    tester = E2ETester()
    
    try:
        tester.run_all()
    except KeyboardInterrupt:
        print(f"\n{YELLOW}Tests interrupted by user{RESET}")
    except Exception as e:
        print(f"\n{RED}Unexpected error: {e}{RESET}")

if __name__ == "__main__":
    main()
