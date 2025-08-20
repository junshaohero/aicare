from app.models.user import User
from app.models.website import Website
from app.models.session import Session
from app.models.page_view import PageView
from app.models.report import Report

# 导出所有模型
__all__ = ['User', 'Website', 'Session', 'PageView', 'Report']

def init_db():
    """初始化数据库"""
    from app import db
    
    # 创建所有表
    db.create_all()
    
    # 创建默认管理员用户
    User.create_admin_user()
    
    print("数据库初始化完成")

def drop_db():
    """删除所有数据库表"""
    from app import db
    db.drop_all()
    print("数据库表已删除")

def reset_db():
    """重置数据库"""
    drop_db()
    init_db()
    print("数据库已重置")