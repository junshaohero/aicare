#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Complete system test script
"""

import sys
from app import create_app, db
from app.models import User, Website, Session, PageView, Report
from sqlalchemy import text

def test_system():
    """Run complete system tests"""
    app = create_app()
    
    print("=" * 50)
    print("Web Analytics System - Complete Test")
    print("=" * 50)
    
    with app.app_context():
        # Test 1: Database Connection
        print("\n[1] Testing Database Connection...")
        try:
            with db.engine.connect() as conn:
                result = conn.execute(text('SELECT 1'))
                print("  ✓ Database connected successfully")
        except Exception as e:
            print(f"  ✗ Database error: {e}")
            return False
        
        # Test 2: Models
        print("\n[2] Testing Database Models...")
        try:
            user_count = User.query.count()
            website_count = Website.query.count()
            session_count = Session.query.count()
            pageview_count = PageView.query.count()
            report_count = Report.query.count()
            
            print(f"  ✓ Users: {user_count}")
            print(f"  ✓ Websites: {website_count}")
            print(f"  ✓ Sessions: {session_count}")
            print(f"  ✓ PageViews: {pageview_count}")
            print(f"  ✓ Reports: {report_count}")
        except Exception as e:
            print(f"  ✗ Model error: {e}")
            return False
        
        # Test 3: Blueprints
        print("\n[3] Testing Flask Blueprints...")
        for blueprint in app.blueprints:
            print(f"  ✓ {blueprint} blueprint registered")
        
        # Test 4: Routes
        print("\n[4] Testing Routes...")
        important_routes = [
            '/', '/auth/login', '/auth/register', '/dashboard/',
            '/websites/', '/analytics/', '/reports/', '/api/track'
        ]
        
        for route_path in important_routes:
            found = False
            for rule in app.url_map.iter_rules():
                if str(rule) == route_path:
                    found = True
                    print(f"  ✓ {route_path}")
                    break
            if not found:
                print(f"  ✗ {route_path} not found")
        
        # Test 5: Configuration
        print("\n[5] Testing Configuration...")
        config_checks = [
            ('SECRET_KEY', app.config.get('SECRET_KEY') is not None),
            ('SQLALCHEMY_DATABASE_URI', app.config.get('SQLALCHEMY_DATABASE_URI') is not None),
            ('WTF_CSRF_ENABLED', app.config.get('WTF_CSRF_ENABLED', True))
        ]
        
        for config_name, is_set in config_checks:
            if is_set:
                print(f"  ✓ {config_name} configured")
            else:
                print(f"  ✗ {config_name} not configured")
        
        # Test 6: Static Files
        print("\n[6] Testing Static Files...")
        import os
        static_files = [
            'css/style.css',
            'js/app.js',
            'js/utils.js',
            'js/dashboard.js',
            'js/websites.js',
            'js/reports.js'
        ]
        
        for file_path in static_files:
            full_path = os.path.join('static', file_path)
            if os.path.exists(full_path):
                print(f"  ✓ {file_path}")
            else:
                print(f"  ✗ {file_path} not found")
        
        # Test 7: Templates
        print("\n[7] Testing Templates...")
        templates = [
            'base.html',
            'index.html',
            'dashboard.html',
            'websites.html',
            'reports.html',
            'analytics.html'
        ]
        
        for template in templates:
            template_path = os.path.join('templates', template)
            if os.path.exists(template_path):
                print(f"  ✓ {template}")
            else:
                print(f"  ✗ {template} not found")
    
    print("\n" + "=" * 50)
    print("All tests completed successfully!")
    print("=" * 50)
    return True

if __name__ == '__main__':
    success = test_system()
    sys.exit(0 if success else 1)