#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数据库初始化脚本
用于创建数据库表和初始数据
"""

import os
import sys
import getpass
from datetime import datetime

# 添加项目根目录到Python路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app, db
from app.models import User, Website, Session, PageView, Report

def init_database():
    """初始化数据库"""
    app = create_app()
    
    with app.app_context():
        print("正在创建数据库表...")
        
        # 删除现有表（如果存在）
        db.drop_all()
        
        # 创建所有表
        db.create_all()
        
        print("数据库表创建完成")
        
        # 创建管理员用户
        print("正在创建管理员用户...")
        admin_email = os.environ.get('ADMIN_EMAIL', 'admin@example.com')
        admin_password = os.environ.get('ADMIN_PASSWORD', 'Admin123!@#')  # 默认密码满足强度要求
        print(f"管理员邮箱: {admin_email}")
        print(f"管理员密码: {admin_password}")
        
        admin = User(
            email=admin_email,
            name='系统管理员',
            password=admin_password,
            role='admin'
        )
        db.session.add(admin)
        db.session.commit()
        print(f"管理员用户创建成功: {admin.email}")
        
        # 创建示例用户（只在开发环境）
        if os.environ.get('FLASK_ENV') != 'production':
            print("正在创建示例用户...")
            demo_user = User(
                email='demo@example.com',
                name='演示用户',
                password='Demo@2024#Strong',  # 使用强密码
                role='user'
            )
            db.session.add(demo_user)
        else:
            demo_user = None
        
        try:
            db.session.commit()
            print(f"示例用户创建成功: {demo_user.email}")
        except Exception as e:
            db.session.rollback()
            print(f"创建示例用户失败: {e}")
        
        # 为演示用户创建示例网站
        if demo_user:
            print("正在创建示例网站...")
            demo_website = Website(
                user_id=demo_user.id,
                name='演示网站',
                url='https://example.com',
                description='这是一个演示网站，用于展示网站分析功能'
            )
            db.session.add(demo_website)
            
            try:
                db.session.commit()
                print(f"示例网站创建成功: {demo_website.name}")
                print(f"跟踪代码: {demo_website.tracking_code}")
                
                # 创建一些示例数据
                print("正在创建示例访问数据...")
                create_sample_data(demo_website.id)
            except Exception as e:
                db.session.rollback()
                print(f"创建示例网站失败: {e}")
        else:
            demo_website = None
        
        print("\n数据库初始化完成！")
        print("\n登录信息:")
        print(f"管理员 - 邮箱: {admin_email}")
        if demo_user:
            print(f"演示用户 - 邮箱: demo@example.com")
            print(f"\n演示网站跟踪代码: {demo_website.tracking_code}")

def create_sample_data(website_id):
    """创建示例访问数据"""
    from datetime import timedelta
    import random
    
    # 创建示例会话和页面浏览数据
    sample_pages = [
        {'url': '/', 'title': '首页'},
        {'url': '/about', 'title': '关于我们'},
        {'url': '/products', 'title': '产品页面'},
        {'url': '/contact', 'title': '联系我们'},
        {'url': '/blog', 'title': '博客'},
        {'url': '/blog/article-1', 'title': '文章1'},
        {'url': '/blog/article-2', 'title': '文章2'}
    ]
    
    sample_referrers = [
        'https://google.com',
        'https://baidu.com',
        'https://bing.com',
        'https://facebook.com',
        'direct',
        'https://twitter.com'
    ]
    
    sample_user_agents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:89.0) Gecko/20100101 Firefox/89.0',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.1 Safari/605.1.15',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1'
    ]
    
    # 生成过去30天的数据
    for day in range(30):
        date = datetime.utcnow() - timedelta(days=day)
        
        # 每天生成随机数量的会话（5-50个）
        daily_sessions = random.randint(5, 50)
        
        for _ in range(daily_sessions):
            # 创建会话
            import uuid
            session_id = str(uuid.uuid4())
            session = Session(
                session_id=session_id,
                website_id=website_id,
                ip_address=f"192.168.1.{random.randint(1, 254)}",
                user_agent=random.choice(sample_user_agents)
            )
            # 设置开始时间
            session.start_time = date.replace(
                hour=random.randint(0, 23),
                minute=random.randint(0, 59),
                second=random.randint(0, 59)
            )
            db.session.add(session)
            db.session.flush()  # 获取session.id
            
            # 为每个会话生成1-10个页面浏览
            session_pages = random.randint(1, 10)
            session_start = session.start_time
            
            for page_num in range(session_pages):
                page_info = random.choice(sample_pages)
                referrer = random.choice(sample_referrers) if page_num == 0 else None
                
                # 页面浏览时间递增
                view_time = session_start + timedelta(minutes=page_num * random.randint(1, 5))
                
                page_view = PageView(
                    website_id=website_id,
                    session_id=session.id,
                    page_url=page_info['url'],
                    page_title=page_info['title'],
                    referrer=referrer
                )
                # 设置时间戳和停留时间
                page_view.timestamp = view_time
                page_view.duration = random.randint(30, 300)  # 30秒到5分钟
                db.session.add(page_view)
            
            # 更新会话结束时间
            session.end_time = session_start + timedelta(minutes=session_pages * random.randint(1, 5))
            session.page_count = session_pages
    
    try:
        db.session.commit()
        print(f"示例访问数据创建成功")
    except Exception as e:
        db.session.rollback()
        print(f"创建示例数据失败: {e}")

if __name__ == '__main__':
    init_database()