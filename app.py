#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Flask应用主文件
用于启动Web应用
"""

import os
from app import create_app, db
from app.models import User, Website, Session, PageView, Report

# 创建Flask应用实例
app = create_app()

# 添加shell上下文处理器，方便在Flask shell中使用
@app.shell_context_processor
def make_shell_context():
    return {
        'db': db,
        'User': User,
        'Website': Website,
        'Session': Session,
        'PageView': PageView,
        'Report': Report
    }

# 创建CLI命令
@app.cli.command()
def init_db():
    """初始化数据库"""
    from app.models import init_db
    init_db()
    print('数据库初始化完成')

@app.cli.command()
def reset_db():
    """重置数据库"""
    from app.models import reset_db
    reset_db()
    print('数据库重置完成')

@app.cli.command()
def create_admin():
    """创建管理员用户"""
    email = input('请输入管理员邮箱: ')
    name = input('请输入管理员姓名: ')
    password = input('请输入管理员密码: ')
    
    # 检查用户是否已存在
    if User.query.filter_by(email=email).first():
        print('该邮箱已被使用')
        return
    
    # 创建管理员用户
    admin = User(
        email=email,
        name=name,
        role='admin'
    )
    admin.set_password(password)
    
    db.session.add(admin)
    db.session.commit()
    
    print(f'管理员用户 {email} 创建成功')

@app.cli.command()
def create_sample_data():
    """创建示例数据"""
    from init_db import create_sample_data
    
    # 查找演示网站
    demo_website = Website.query.filter_by(name='演示网站').first()
    if not demo_website:
        print('未找到演示网站，请先运行 init_db.py')
        return
    
    create_sample_data(demo_website.id)
    print('示例数据创建完成')

if __name__ == '__main__':
    # 在应用上下文中创建数据库表
    with app.app_context():
        db.create_all()
    
    # 启动应用 - 安全配置
    import os
    debug_mode = os.environ.get('FLASK_ENV') != 'production'
    host = os.environ.get('FLASK_HOST', '127.0.0.1')  # 默认只监听本地
    port = int(os.environ.get('FLASK_PORT', 5001))
    
    app.run(
        host=host,
        port=port,
        debug=debug_mode
    )