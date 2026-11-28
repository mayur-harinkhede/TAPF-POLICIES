import urllib.request
import urllib.parse
import json
import http.cookiejar
import sys

BASE_URL = "http://localhost:3000"

def run_tests():
    print("=== LIVE INTEGRATION TEST: AUTH & POLICY RAG ===")
    
    # 1. Test unauthenticated request to /api/auth/me
    print("\n1. Testing unauthenticated request to /api/auth/me...")
    try:
        req = urllib.request.Request(f"{BASE_URL}/api/auth/me")
        with urllib.request.urlopen(req) as resp:
            print("ERROR: Expected 401 but got", resp.status)
            return False
    except urllib.error.HTTPError as e:
        assert e.code == 401, f"Expected 401, got {e.code}"
        print(f"PASS: Unauthenticated access blocked with {e.code}")

    # 2. Test legacy mock user rejection
    print("\n2. Testing legacy mock user rejection...")
    mock_payload = urllib.parse.urlencode({}).encode('utf-8')
    cookie_str = "session_token=" + "eyJ1c2VySWQiOiJ1c3ItZW1wLTEiLCJlbWFpbCI6ImVtcGxveWVlQGNvbXBhbnkuY29tIiwicm9sZSI6ImVtcGxveWVlIiwibmFtZSI6IkFsZXgifQ=="
    req = urllib.request.Request(f"{BASE_URL}/api/auth/me", headers={"Cookie": cookie_str})
    try:
        with urllib.request.urlopen(req) as resp:
            print("ERROR: Mock user should have been rejected!")
            return False
    except urllib.error.HTTPError as e:
        assert e.code == 401, f"Expected 401, got {e.code}"
        print(f"PASS: Mock user 'Alex' rejected with {e.code}")

    # 3. Test dummy login fails
    print("\n3. Testing dummy login fails when no users registered...")
    login_data = json.dumps({"email": "employee@company.com", "password": "password123"}).encode('utf-8')
    req = urllib.request.Request(f"{BASE_URL}/api/auth/login", data=login_data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as resp:
            print("ERROR: Dummy login should have failed!")
            return False
    except urllib.error.HTTPError as e:
        assert e.code == 401, f"Expected 401, got {e.code}"
        body = json.loads(e.read().decode('utf-8'))
        print(f"PASS: Dummy login rejected with: {body.get('error')}")

    # 4. Test user registration
    print("\n4. Testing real user registration via /api/auth/register...")
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    
    import time
    ts = int(time.time())
    email = f"ravi.kumar_{ts}@company.com"
    reg_data = json.dumps({
        "full_name": "Ravi Kumar",
        "email": email,
        "password": "CorporatePassword2026!",
        "department_id": "dep-2",
        "job_title": "IT Systems Engineer"
    }).encode('utf-8')
    
    req = urllib.request.Request(f"{BASE_URL}/api/auth/register", data=reg_data, headers={"Content-Type": "application/json"})
    with opener.open(req) as resp:
        assert resp.status in (200, 201), f"Expected 200/201, got {resp.status}"
        data = json.loads(resp.read().decode('utf-8'))
        print(f"PASS: User registered: {data['user']['full_name']} ({data['user']['role']})")
        assert data['user']['full_name'] == "Ravi Kumar"
        assert data['user']['email'] == email

    # 5. Verify /api/auth/me returns the registered user
    print("\n5. Testing /api/auth/me with registered session...")
    req = urllib.request.Request(f"{BASE_URL}/api/auth/me")
    with opener.open(req) as resp:
        assert resp.status == 200
        data = json.loads(resp.read().decode('utf-8'))
        print(f"PASS: /api/auth/me verified: {data['user']['full_name']} | Department: {data['user']['department_name']}")
        assert data['user']['full_name'] == "Ravi Kumar"
        assert "Alex" not in data['user']['full_name']

    # 6. Test 'what is my name' query recognizes the registered user
    print("\n6. Testing profile question 'what is my name'...")
    chat_data = json.dumps({
        "query": "what is my name and role?"
    }).encode('utf-8')
    req = urllib.request.Request(f"{BASE_URL}/api/chat", data=chat_data, headers={"Content-Type": "application/json"})
    with opener.open(req) as resp:
        assert resp.status == 200
        data = json.loads(resp.read().decode('utf-8'))
        assistant_reply = data['assistant_message']['content']
        print(f"PASS: Bot response: {assistant_reply}")
        assert "Ravi Kumar" in assistant_reply
        assert "IT Systems Engineer" in assistant_reply

    # 7. Test policy RAG question
    print("\n7. Testing policy question in Data Privacy category...")
    chat_data = json.dumps({
        "query": "What is the policy regarding reporting personal data breaches or lost devices?",
        "category_id": "privacy"
    }).encode('utf-8')
    req = urllib.request.Request(f"{BASE_URL}/api/chat", data=chat_data, headers={"Content-Type": "application/json"})
    with opener.open(req) as resp:
        assert resp.status == 200
        data = json.loads(resp.read().decode('utf-8'))
        assistant_reply = data['assistant_message']['content']
        citations = data['assistant_message']['citations']
        print(f"PASS: Policy Bot Answer length: {len(assistant_reply)} chars")
        print(f"PASS: Citations returned: {len(citations)}")
        for c in citations:
            sec = c.get('section_title') or c.get('section_heading') or 'General'
            title = c.get('policy_title') or c.get('document_title') or 'Policy'
            page = c.get('page_number', 1)
            print(f"  - [{title}] Section {sec} (Page {page})")
        assert len(citations) > 0
        assert any("PRIV-POL-001" in c.get('policy_id', '') or "Privacy" in str(c) for c in citations)

    print("\n=== ALL INTEGRATION CHECKS PASSED SUCCESSFULLY ===")
    return True

if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
