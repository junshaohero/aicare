from datetime import datetime
from app import db

class PageView(db.Model):
    """页面浏览模型"""
    __tablename__ = 'page_views'
    
    id = db.Column(db.Integer, primary_key=True)
    website_id = db.Column(db.Integer, db.ForeignKey('websites.id'), nullable=False, index=True)
    session_id = db.Column(db.Integer, db.ForeignKey('sessions.id'), nullable=False, index=True)
    page_url = db.Column(db.String(1000), nullable=False)
    page_title = db.Column(db.String(500))
    referrer = db.Column(db.String(1000))
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    duration = db.Column(db.Integer, default=0)  # 页面停留时间（秒）
    
    def __init__(self, website_id, session_id, page_url, page_title=None, referrer=None):
        self.website_id = website_id
        self.session_id = session_id
        self.page_url = page_url
        self.page_title = page_title
        self.referrer = referrer
    
    def set_duration(self, duration):
        """设置页面停留时间"""
        self.duration = duration
        db.session.commit()
    
    def get_page_path(self):
        """获取页面路径（去除域名）"""
        from urllib.parse import urlparse
        parsed = urlparse(self.page_url)
        return parsed.path or '/'
    
    def get_referrer_domain(self):
        """获取来源域名"""
        if not self.referrer:
            return 'Direct'
        
        from urllib.parse import urlparse
        parsed = urlparse(self.referrer)
        domain = parsed.netloc
        
        if not domain:
            return 'Direct'
        
        # 检查是否为搜索引擎
        search_engines = {
            'google.com': 'Google',
            'bing.com': 'Bing',
            'yahoo.com': 'Yahoo',
            'baidu.com': 'Baidu',
            'duckduckgo.com': 'DuckDuckGo'
        }
        
        for engine_domain, engine_name in search_engines.items():
            if engine_domain in domain:
                return engine_name
        
        return domain
    
    def get_referrer_type(self):
        """获取来源类型"""
        if not self.referrer:
            return 'direct'
        
        referrer_domain = self.get_referrer_domain()
        
        # 搜索引擎
        search_engines = ['Google', 'Bing', 'Yahoo', 'Baidu', 'DuckDuckGo']
        if referrer_domain in search_engines:
            return 'search'
        
        # 社交媒体
        social_media = ['facebook.com', 'twitter.com', 'linkedin.com', 'instagram.com', 'weibo.com']
        for social in social_media:
            if social in referrer_domain.lower():
                return 'social'
        
        # 其他外部链接
        return 'referral'
    
    def is_exit_page(self):
        """判断是否为退出页面"""
        # 检查这是否是会话中的最后一个页面浏览
        last_view = PageView.query.filter_by(session_id=self.session_id).order_by(PageView.timestamp.desc()).first()
        return last_view and last_view.id == self.id
    
    def get_next_page(self):
        """获取下一个访问的页面"""
        next_view = PageView.query.filter(
            PageView.session_id == self.session_id,
            PageView.timestamp > self.timestamp
        ).order_by(PageView.timestamp).first()
        
        return next_view.page_url if next_view else None
    
    def to_dict(self):
        """转换为字典"""
        return {
            'id': self.id,
            'website_id': self.website_id,
            'session_id': self.session_id,
            'page_url': self.page_url,
            'page_title': self.page_title,
            'page_path': self.get_page_path(),
            'referrer': self.referrer,
            'referrer_domain': self.get_referrer_domain(),
            'referrer_type': self.get_referrer_type(),
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'duration': self.duration,
            'is_exit_page': self.is_exit_page(),
            'next_page': self.get_next_page()
        }
    
    def __repr__(self):
        return f'<PageView {self.page_url}>'
    
    @staticmethod
    def get_popular_pages(website_id, limit=10):
        """获取热门页面"""
        from sqlalchemy import func
        
        result = db.session.query(
            PageView.page_url,
            PageView.page_title,
            func.count(PageView.id).label('views')
        ).filter(
            PageView.website_id == website_id
        ).group_by(
            PageView.page_url, PageView.page_title
        ).order_by(
            func.count(PageView.id).desc()
        ).limit(limit).all()
        
        return [{
            'page_url': row.page_url,
            'page_title': row.page_title,
            'views': row.views
        } for row in result]
    
    @staticmethod
    def get_traffic_sources(website_id, limit=10):
        """获取流量来源"""
        from sqlalchemy import func, case
        
        # 使用CASE语句来分类来源
        referrer_type = case(
            (PageView.referrer.is_(None), 'Direct'),
            (PageView.referrer == '', 'Direct'),
            else_=PageView.referrer
        )
        
        result = db.session.query(
            referrer_type.label('source'),
            func.count(PageView.id).label('visits')
        ).filter(
            PageView.website_id == website_id
        ).group_by(
            referrer_type
        ).order_by(
            func.count(PageView.id).desc()
        ).limit(limit).all()
        
        return [{
            'source': row.source if row.source != 'Direct' else 'Direct',
            'visits': row.visits
        } for row in result]