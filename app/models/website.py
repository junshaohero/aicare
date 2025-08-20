from datetime import datetime
import uuid
import secrets
import html
from app import db

class Website(db.Model):
    """网站模型"""
    __tablename__ = 'websites'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    name = db.Column(db.String(255), nullable=False)
    url = db.Column(db.String(500), nullable=False)
    description = db.Column(db.Text)
    tracking_code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    api_key = db.Column(db.String(64), unique=True, nullable=True, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    # 关系
    sessions = db.relationship('Session', backref='website', lazy='dynamic', cascade='all, delete-orphan')
    page_views = db.relationship('PageView', backref='website', lazy='dynamic', cascade='all, delete-orphan')
    reports = db.relationship('Report', backref='website', lazy='dynamic', cascade='all, delete-orphan')
    
    def __init__(self, user_id, name, url, description=None):
        self.user_id = user_id
        self.name = name
        self.url = url
        self.description = description
        self.tracking_code = self.generate_tracking_code()
        self.api_key = self.generate_api_key()
    
    @staticmethod
    def generate_tracking_code():
        """生成唯一的跟踪代码"""
        return str(uuid.uuid4()).replace('-', '')[:16]
    
    @staticmethod
    def generate_api_key():
        """生成安全的API密钥"""
        return secrets.token_urlsafe(48)
    
    def get_tracking_script(self):
        """获取JavaScript跟踪代码"""
        script = f"""
<!-- Website Analytics Tracking Code -->
<script>
(function() {{
    var trackingCode = '{html.escape(self.tracking_code)}';
    var apiUrl = '/api/track';
    var sessionId = sessionStorage.getItem('analytics_session') || generateSessionId();
    sessionStorage.setItem('analytics_session', sessionId);
    
    function generateSessionId() {{
        return 'sess_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
    }}
    
    function trackPageView() {{
        var data = {{
            tracking_code: trackingCode,
            page_url: window.location.href,
            page_title: document.title,
            referrer: document.referrer,
            session_id: sessionId,
            user_agent: navigator.userAgent,
            timestamp: new Date().toISOString()
        }};
        
        fetch(apiUrl, {{
            method: 'POST',
            headers: {{
                'Content-Type': 'application/json',
            }},
            body: JSON.stringify(data)
        }}).catch(function(error) {{
            console.log('Analytics tracking error:', error);
        }});
    }}
    
    // 页面加载时跟踪
    if (document.readyState === 'loading') {{
        document.addEventListener('DOMContentLoaded', trackPageView);
    }} else {{
        trackPageView();
    }}
    
    // 跟踪页面停留时间
    var startTime = Date.now();
    window.addEventListener('beforeunload', function() {{
        var duration = Math.round((Date.now() - startTime) / 1000);
        navigator.sendBeacon(apiUrl + '/duration', JSON.stringify({{
            tracking_code: trackingCode,
            session_id: sessionId,
            duration: duration
        }}));
    }});
}})();
</script>
"""
        return script
    
    def get_total_views(self):
        """获取总页面浏览量"""
        return self.page_views.count()
    
    def get_unique_visitors(self):
        """获取独立访客数"""
        return self.sessions.count()
    
    def get_recent_views(self, days=7):
        """获取最近几天的浏览量"""
        from datetime import timedelta
        from app.models.page_view import PageView
        since = datetime.utcnow() - timedelta(days=days)
        return self.page_views.filter(PageView.timestamp >= since).count()
    
    def get_bounce_rate(self):
        """计算跳出率"""
        total_sessions = self.sessions.count()
        if total_sessions == 0:
            return 0
        
        single_page_sessions = self.sessions.filter_by(page_count=1).count()
        return round((single_page_sessions / total_sessions) * 100, 2)
    
    def get_avg_session_duration(self):
        """计算平均会话时长（秒）"""
        from sqlalchemy import func
        from app.models.session import Session
        result = db.session.query(
            func.avg(func.julianday(Session.end_time) - func.julianday(Session.start_time)) * 86400
        ).filter(
            Session.website_id == self.id,
            Session.end_time.isnot(None)
        ).scalar()
        
        return round(result or 0, 2)
    
    def to_dict(self):
        """转换为字典"""
        return {
            'id': self.id,
            'name': self.name,
            'url': self.url,
            'description': self.description,
            'tracking_code': self.tracking_code,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'is_active': self.is_active,
            'total_views': self.get_total_views(),
            'unique_visitors': self.get_unique_visitors(),
            'bounce_rate': self.get_bounce_rate()
        }
    
    def __repr__(self):
        return f'<Website {self.name}>'