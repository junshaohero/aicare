from datetime import datetime
import json
from app import db

class Report(db.Model):
    """报告模型"""
    __tablename__ = 'reports'
    
    id = db.Column(db.Integer, primary_key=True)
    website_id = db.Column(db.Integer, db.ForeignKey('websites.id'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    report_name = db.Column(db.String(255), nullable=False)
    report_data = db.Column(db.Text)  # JSON格式的报告数据
    report_type = db.Column(db.String(50), default='custom')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    
    def __init__(self, website_id, user_id, report_name, report_data=None, report_type='custom'):
        self.website_id = website_id
        self.user_id = user_id
        self.report_name = report_name
        self.report_data = json.dumps(report_data) if report_data else None
        self.report_type = report_type
    
    def set_data(self, data):
        """设置报告数据"""
        self.report_data = json.dumps(data)
    
    def get_data(self):
        """获取报告数据"""
        if self.report_data:
            try:
                return json.loads(self.report_data)
            except json.JSONDecodeError:
                return {}
        return {}
    
    def generate_overview_report(self):
        """生成概览报告"""
        from app.models.website import Website
        from app.models.page_view import PageView
        from app.models.session import Session
        from sqlalchemy import func
        from datetime import timedelta
        
        website = Website.query.get(self.website_id)
        if not website:
            return {}
        
        # 基础统计
        total_views = website.get_total_views()
        unique_visitors = website.get_unique_visitors()
        bounce_rate = website.get_bounce_rate()
        avg_duration = website.get_avg_session_duration()
        
        # 最近7天的数据
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        recent_views = PageView.query.filter(
            PageView.website_id == self.website_id,
            PageView.timestamp >= seven_days_ago
        ).count()
        
        recent_visitors = Session.query.filter(
            Session.website_id == self.website_id,
            Session.start_time >= seven_days_ago
        ).count()
        
        # 每日访问量（最近7天）
        daily_views = []
        for i in range(7):
            day_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=i)
            day_end = day_start + timedelta(days=1)
            
            views = PageView.query.filter(
                PageView.website_id == self.website_id,
                PageView.timestamp >= day_start,
                PageView.timestamp < day_end
            ).count()
            
            daily_views.append({
                'date': day_start.strftime('%Y-%m-%d'),
                'views': views
            })
        
        daily_views.reverse()  # 按时间正序排列
        
        # 热门页面
        popular_pages = PageView.get_popular_pages(self.website_id, limit=5)
        
        # 流量来源
        traffic_sources = PageView.get_traffic_sources(self.website_id, limit=5)
        
        # 浏览器统计
        browser_stats = self._get_browser_stats()
        
        report_data = {
            'overview': {
                'total_views': total_views,
                'unique_visitors': unique_visitors,
                'bounce_rate': bounce_rate,
                'avg_session_duration': avg_duration,
                'recent_views_7d': recent_views,
                'recent_visitors_7d': recent_visitors
            },
            'daily_views': daily_views,
            'popular_pages': popular_pages,
            'traffic_sources': traffic_sources,
            'browser_stats': browser_stats,
            'generated_at': datetime.utcnow().isoformat()
        }
        
        self.set_data(report_data)
        return report_data
    
    def _get_browser_stats(self):
        """获取浏览器统计"""
        from app.models.session import Session
        from sqlalchemy import func
        
        sessions = Session.query.filter_by(website_id=self.website_id).all()
        browser_count = {}
        os_count = {}
        
        for session in sessions:
            browser_info = session.get_browser_info()
            browser = browser_info['browser']
            os = browser_info['os']
            
            browser_count[browser] = browser_count.get(browser, 0) + 1
            os_count[os] = os_count.get(os, 0) + 1
        
        return {
            'browsers': [{'name': k, 'count': v} for k, v in sorted(browser_count.items(), key=lambda x: x[1], reverse=True)],
            'operating_systems': [{'name': k, 'count': v} for k, v in sorted(os_count.items(), key=lambda x: x[1], reverse=True)]
        }
    
    def generate_traffic_report(self, start_date=None, end_date=None):
        """生成流量报告"""
        from app.models.page_view import PageView
        from app.models.session import Session
        from sqlalchemy import func
        
        if not start_date:
            start_date = datetime.utcnow() - timedelta(days=30)
        if not end_date:
            end_date = datetime.utcnow()
        
        # 时间段内的页面浏览
        page_views = PageView.query.filter(
            PageView.website_id == self.website_id,
            PageView.timestamp >= start_date,
            PageView.timestamp <= end_date
        )
        
        # 时间段内的会话
        sessions = Session.query.filter(
            Session.website_id == self.website_id,
            Session.start_time >= start_date,
            Session.start_time <= end_date
        )
        
        # 每小时访问量分布
        hourly_views = db.session.query(
            func.strftime('%H', PageView.timestamp).label('hour'),
            func.count(PageView.id).label('views')
        ).filter(
            PageView.website_id == self.website_id,
            PageView.timestamp >= start_date,
            PageView.timestamp <= end_date
        ).group_by(
            func.strftime('%H', PageView.timestamp)
        ).all()
        
        hourly_data = [{'hour': int(row.hour), 'views': row.views} for row in hourly_views]
        
        report_data = {
            'period': {
                'start_date': start_date.isoformat(),
                'end_date': end_date.isoformat()
            },
            'summary': {
                'total_views': page_views.count(),
                'total_sessions': sessions.count(),
                'avg_pages_per_session': round(page_views.count() / max(sessions.count(), 1), 2)
            },
            'hourly_distribution': hourly_data,
            'generated_at': datetime.utcnow().isoformat()
        }
        
        self.set_data(report_data)
        return report_data
    
    def to_dict(self):
        """转换为字典"""
        return {
            'id': self.id,
            'website_id': self.website_id,
            'user_id': self.user_id,
            'report_name': self.report_name,
            'report_type': self.report_type,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'data': self.get_data()
        }
    
    def __repr__(self):
        return f'<Report {self.report_name}>'
    
    @staticmethod
    def create_overview_report(website_id, user_id, name=None):
        """创建概览报告"""
        if not name:
            name = f"概览报告 - {datetime.utcnow().strftime('%Y-%m-%d')}"
        
        report = Report(
            website_id=website_id,
            user_id=user_id,
            report_name=name,
            report_type='overview'
        )
        
        db.session.add(report)
        db.session.commit()
        
        # 生成报告数据
        report.generate_overview_report()
        db.session.commit()
        
        return report