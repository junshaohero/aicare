from datetime import datetime
from app import db

class Session(db.Model):
    """会话模型"""
    __tablename__ = 'sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.String(100), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    website_id = db.Column(db.Integer, db.ForeignKey('websites.id'), nullable=False, index=True)
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.Text)
    start_time = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    end_time = db.Column(db.DateTime)
    page_count = db.Column(db.Integer, default=0)
    
    # 关系
    page_views = db.relationship('PageView', backref='session', lazy='dynamic', cascade='all, delete-orphan')
    
    def __init__(self, session_id, website_id, ip_address=None, user_agent=None, user_id=None):
        self.session_id = session_id
        self.website_id = website_id
        self.ip_address = ip_address
        self.user_agent = user_agent
        self.user_id = user_id
    
    def add_page_view(self, page_url, page_title=None, referrer=None):
        """添加页面浏览记录"""
        from app.models.page_view import PageView
        
        page_view = PageView(
            website_id=self.website_id,
            session_id=self.id,
            page_url=page_url,
            page_title=page_title,
            referrer=referrer
        )
        
        db.session.add(page_view)
        
        # 更新页面计数
        self.page_count = self.page_views.count() + 1
        
        # 更新会话结束时间
        self.end_time = datetime.utcnow()
        
        # 不在模型方法中直接提交，应该由调用者管理事务
        # db.session.commit()
        return page_view
    
    def get_duration(self):
        """获取会话持续时间（秒）"""
        if self.end_time:
            delta = self.end_time - self.start_time
            return delta.total_seconds()
        return 0
    
    def get_pages_visited(self):
        """获取访问的页面列表"""
        return self.page_views.order_by('timestamp').all()
    
    def is_bounce(self):
        """判断是否为跳出会话（只访问一个页面）"""
        return self.page_count <= 1
    
    def get_entry_page(self):
        """获取入口页面"""
        first_view = self.page_views.order_by('timestamp').first()
        return first_view.page_url if first_view else None
    
    def get_exit_page(self):
        """获取退出页面"""
        last_view = self.page_views.order_by('timestamp desc').first()
        return last_view.page_url if last_view else None
    
    def get_browser_info(self):
        """解析浏览器信息"""
        if not self.user_agent:
            return {'browser': 'Unknown', 'os': 'Unknown'}
        
        user_agent = self.user_agent.lower()
        
        # 简单的浏览器检测
        if 'chrome' in user_agent:
            browser = 'Chrome'
        elif 'firefox' in user_agent:
            browser = 'Firefox'
        elif 'safari' in user_agent:
            browser = 'Safari'
        elif 'edge' in user_agent:
            browser = 'Edge'
        else:
            browser = 'Other'
        
        # 简单的操作系统检测
        if 'windows' in user_agent:
            os = 'Windows'
        elif 'mac' in user_agent:
            os = 'macOS'
        elif 'linux' in user_agent:
            os = 'Linux'
        elif 'android' in user_agent:
            os = 'Android'
        elif 'ios' in user_agent:
            os = 'iOS'
        else:
            os = 'Other'
        
        return {'browser': browser, 'os': os}
    
    def to_dict(self):
        """转换为字典"""
        browser_info = self.get_browser_info()
        return {
            'id': self.id,
            'session_id': self.session_id,
            'website_id': self.website_id,
            'start_time': self.start_time.isoformat() if self.start_time else None,
            'end_time': self.end_time.isoformat() if self.end_time else None,
            'duration': self.get_duration(),
            'page_count': self.page_count,
            'is_bounce': self.is_bounce(),
            'entry_page': self.get_entry_page(),
            'exit_page': self.get_exit_page(),
            'browser': browser_info['browser'],
            'os': browser_info['os'],
            'ip_address': self.ip_address
        }
    
    def __repr__(self):
        return f'<Session {self.session_id}>'
    
    @staticmethod
    def get_or_create(session_id, website_id, ip_address=None, user_agent=None):
        """获取或创建会话"""
        session = Session.query.filter_by(session_id=session_id).first()
        if not session:
            session = Session(
                session_id=session_id,
                website_id=website_id,
                ip_address=ip_address,
                user_agent=user_agent
            )
            db.session.add(session)
            db.session.commit()
        return session