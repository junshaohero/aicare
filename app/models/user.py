from datetime import datetime
import re
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from app import db

class User(UserMixin, db.Model):
    """用户模型"""
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    role = db.Column(db.String(20), default='user', nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    # 密码重置字段
    reset_token = db.Column(db.String(128), nullable=True)
    reset_token_expiry = db.Column(db.DateTime, nullable=True)
    
    # 关系
    websites = db.relationship('Website', backref='owner', lazy='dynamic', cascade='all, delete-orphan')
    sessions = db.relationship('Session', backref='user', lazy='dynamic')
    reports = db.relationship('Report', backref='user', lazy='dynamic')
    
    def __init__(self, email, name, password=None, role='user'):
        self.email = email
        self.name = name
        self.role = role
        # 直接设置密码哈希，不进行强度验证（用于初始化时）
        if password:
            self.password_hash = generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)
    
    def set_password(self, password):
        """设置密码哈希"""
        # 验证密码强度
        if not self.validate_password_strength(password):
            raise ValueError('密码不符合安全要求')
        self.password_hash = generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)
    
    def check_password(self, password):
        """验证密码"""
        return check_password_hash(self.password_hash, password)
    
    def is_admin(self):
        """检查是否为管理员"""
        return self.role == 'admin'
    
    def is_premium(self):
        """检查是否为高级用户"""
        return self.role in ['premium', 'admin']
    
    def can_add_website(self):
        """检查是否可以添加网站"""
        if self.is_premium():
            return True
        # 普通用户最多添加3个网站
        return self.websites.count() < 3
    
    def get_website_count(self):
        """获取用户网站数量"""
        return self.websites.filter_by(is_active=True).count()
    
    def to_dict(self):
        """转换为字典"""
        return {
            'id': self.id,
            'email': self.email,
            'name': self.name,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'is_active': self.is_active,
            'website_count': self.get_website_count()
        }
    
    @staticmethod
    def validate_password_strength(password):
        """验证密码强度"""
        if len(password) < 8:
            return False
        # 必须包含大小写字母、数字和特殊字符
        if not re.search(r'[A-Z]', password):
            return False
        if not re.search(r'[a-z]', password):
            return False
        if not re.search(r'[0-9]', password):
            return False
        if not re.search(r'[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]', password):
            return False
        return True
    
    def __repr__(self):
        return f'<User {self.email}>'

    @staticmethod
    def create_admin_user(email='admin@example.com', password=None):
        """创建管理员用户"""
        import os
        admin = User.query.filter_by(email=email).first()
        if not admin:
            if not password:
                # 从环境变量获取或生成强密码
                password = os.environ.get('ADMIN_PASSWORD')
                if not password:
                    import secrets
                    import string
                    alphabet = string.ascii_letters + string.digits + string.punctuation
                    password = ''.join(secrets.choice(alphabet) for i in range(16))
                    print(f"生成的管理员密码: {password}")
            
            try:
                admin = User(
                    email=email,
                    name='系统管理员',
                    role='admin'
                )
                # 临时跳过密码强度检查以设置密码
                admin.password_hash = generate_password_hash(password, method='pbkdf2:sha256', salt_length=16)
                db.session.add(admin)
                db.session.commit()
            except Exception as e:
                db.session.rollback()
                print(f"创建管理员用户失败: {str(e)}")
                raise e
        return admin