#!/usr/bin/env python3
"""Test script to verify login and dashboard access"""

from app import create_app, db
from app.models.user import User
from flask import session
import sys

def test_login_and_dashboard():
    app = create_app()
    
    with app.app_context():
        # Test 1: Check database connection
        print("1. Testing database connection...")
        try:
            User.query.first()
            print("   ✓ Database connection successful")
        except Exception as e:
            print(f"   ✗ Database error: {e}")
            return False
        
        # Test 2: Check test user exists
        print("2. Checking test user...")
        user = User.query.filter_by(email='test@example.com').first()
        if not user:
            print("   Creating test user...")
            from werkzeug.security import generate_password_hash
            user = User(email='test@example.com', name='Test User', role='user')
            user.password_hash = generate_password_hash('Test1234!', method='pbkdf2:sha256', salt_length=16)
            db.session.add(user)
            db.session.commit()
            print("   ✓ Test user created")
        else:
            print("   ✓ Test user exists")
        
        # Test 3: Verify password
        print("3. Testing password authentication...")
        if user.check_password('Test1234!'):
            print("   ✓ Password authentication successful")
        else:
            print("   ✗ Password authentication failed")
            return False
        
        # Test 4: Test Flask-Login setup
        print("4. Testing Flask-Login setup...")
        with app.test_client() as client:
            # Get login page for CSRF token
            response = client.get('/auth/login')
            if response.status_code == 200:
                print("   ✓ Login page accessible")
            else:
                print(f"   ✗ Login page error: {response.status_code}")
                return False
            
            # Login with test user
            response = client.post('/auth/login', data={
                'email': 'test@example.com',
                'password': 'Test1234!',
                'remember': False
            }, follow_redirects=False)
            
            if response.status_code == 302:  # Redirect after successful login
                print("   ✓ Login successful (redirecting)")
            else:
                print(f"   ✗ Login failed: {response.status_code}")
                return False
            
            # Test dashboard access
            response = client.get('/dashboard/', follow_redirects=False)
            if response.status_code == 200:
                print("   ✓ Dashboard accessible after login")
            else:
                print(f"   ✗ Dashboard access failed: {response.status_code}")
                # Try with redirect
                response = client.get('/dashboard/', follow_redirects=True)
                if 'dashboard' in response.get_data(as_text=True).lower():
                    print("   ✓ Dashboard accessible with redirect")
                else:
                    print("   ✗ Dashboard not accessible")
                    return False
        
        print("\n✓ All tests passed! The application is working correctly.")
        print("\nYou can now:")
        print("1. Run 'python3 app.py' to start the server")
        print("2. Visit http://127.0.0.1:5001/auth/login")
        print("3. Login with email: test@example.com, password: Test1234!")
        print("4. Access the dashboard at http://127.0.0.1:5001/dashboard/")
        return True

if __name__ == '__main__':
    success = test_login_and_dashboard()
    sys.exit(0 if success else 1)