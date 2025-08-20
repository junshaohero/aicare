from flask import Blueprint, render_template, request, jsonify
from flask_login import login_required, current_user
from app import db
from app.models.website import Website
from app.models.page_view import PageView
from app.models.session import Session
from app.models.report import Report
from datetime import datetime, timedelta
from sqlalchemy import func

# 创建仪表板蓝图
dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/dashboard')

@dashboard_bp.route('/')
@login_required
def index():
    """仪表板首页"""
    # 获取用户的网站
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    
    # 统计数据（优化为单个查询）
    total_websites = len(websites)
    
    # 使用聚合查询避免N+1问题
    from sqlalchemy import func
    
    # 获取所有网站ID
    website_ids = [w.id for w in websites]
    
    # 单个查询获取总浏览量和访客数
    total_stats = db.session.query(
        func.count(PageView.id).label('total_views'),
        func.count(func.distinct(Session.id)).label('total_visitors')
    ).select_from(PageView).outerjoin(
        Session, PageView.session_id == Session.id
    ).filter(
        PageView.website_id.in_(website_ids)
    ).first() if website_ids else (0, 0)
    
    total_views = total_stats[0] or 0 if total_stats else 0
    total_visitors = total_stats[1] or 0 if total_stats else 0
    
    # 最近7天的数据（优化为单个查询）
    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    
    recent_stats = db.session.query(
        func.count(PageView.id).label('recent_views'),
        func.count(func.distinct(Session.id)).label('recent_visitors')
    ).select_from(PageView).outerjoin(
        Session, PageView.session_id == Session.id
    ).filter(
        PageView.website_id.in_(website_ids),
        PageView.timestamp >= seven_days_ago
    ).first() if website_ids else (0, 0)
    
    recent_views = recent_stats[0] or 0 if recent_stats else 0
    recent_visitors = recent_stats[1] or 0 if recent_stats else 0
    
    # 获取最近的报告
    recent_reports = Report.query.filter_by(user_id=current_user.id).order_by(
        Report.created_at.desc()
    ).limit(5).all()
    
    return render_template('dashboard/index.html', 
                         websites=websites,
                         total_websites=total_websites,
                         total_views=total_views,
                         total_visitors=total_visitors,
                         recent_views=recent_views,
                         recent_visitors=recent_visitors,
                         recent_reports=recent_reports)

@dashboard_bp.route('/overview')
@login_required
def overview():
    """概览页面"""
    # 获取用户的所有网站
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    
    # 选择的网站ID（从查询参数获取）
    selected_website_id = request.args.get('website_id', type=int)
    selected_website = None
    
    if selected_website_id:
        selected_website = Website.query.filter_by(
            id=selected_website_id, 
            user_id=current_user.id
        ).first()
    elif websites:
        selected_website = websites[0]  # 默认选择第一个网站
    
    overview_data = {}
    if selected_website:
        overview_data = get_website_overview(selected_website.id)
    
    return render_template('dashboard/overview.html',
                         websites=websites,
                         selected_website=selected_website,
                         overview_data=overview_data)

@dashboard_bp.route('/api/overview/<int:website_id>')
@login_required
def api_overview(website_id):
    """获取网站概览数据API"""
    # 验证网站所有权
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
    if not website:
        return jsonify({'error': '网站不存在或无权限访问'}), 404
    
    overview_data = get_website_overview(website_id)
    return jsonify(overview_data)

@dashboard_bp.route('/api/chart-data/<int:website_id>')
@login_required
def api_chart_data(website_id):
    """获取图表数据API"""
    # 验证网站所有权
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
    if not website:
        return jsonify({'error': '网站不存在或无权限访问'}), 404
    
    chart_type = request.args.get('type', 'daily_views')
    days = request.args.get('days', 7, type=int)
    
    if chart_type == 'daily_views':
        data = get_daily_views_data(website_id, days)
    elif chart_type == 'hourly_views':
        data = get_hourly_views_data(website_id)
    elif chart_type == 'popular_pages':
        data = get_popular_pages_data(website_id)
    elif chart_type == 'traffic_sources':
        data = get_traffic_sources_data(website_id)
    elif chart_type == 'browser_stats':
        data = get_browser_stats_data(website_id)
    else:
        return jsonify({'error': '不支持的图表类型'}), 400
    
    return jsonify(data)

def get_website_overview(website_id):
    """获取网站概览数据"""
    website = Website.query.get(website_id)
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
        PageView.website_id == website_id,
        PageView.timestamp >= seven_days_ago
    ).count()
    
    recent_visitors = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= seven_days_ago
    ).count()
    
    # 昨天的数据
    yesterday_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=1)
    yesterday_end = yesterday_start + timedelta(days=1)
    
    yesterday_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= yesterday_start,
        PageView.timestamp < yesterday_end
    ).count()
    
    yesterday_visitors = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= yesterday_start,
        Session.start_time < yesterday_end
    ).count()
    
    return {
        'total_views': total_views,
        'unique_visitors': unique_visitors,
        'bounce_rate': bounce_rate,
        'avg_session_duration': avg_duration,
        'recent_views_7d': recent_views,
        'recent_visitors_7d': recent_visitors,
        'yesterday_views': yesterday_views,
        'yesterday_visitors': yesterday_visitors
    }

def get_daily_views_data(website_id, days=7):
    """获取每日访问量数据"""
    daily_data = []
    
    for i in range(days):
        day_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        
        views = PageView.query.filter(
            PageView.website_id == website_id,
            PageView.timestamp >= day_start,
            PageView.timestamp < day_end
        ).count()
        
        visitors = Session.query.filter(
            Session.website_id == website_id,
            Session.start_time >= day_start,
            Session.start_time < day_end
        ).count()
        
        daily_data.append({
            'date': day_start.strftime('%Y-%m-%d'),
            'views': views,
            'visitors': visitors
        })
    
    daily_data.reverse()  # 按时间正序排列
    return daily_data

def get_hourly_views_data(website_id):
    """获取每小时访问量数据（今天）"""
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    hourly_data = []
    for hour in range(24):
        hour_start = today_start + timedelta(hours=hour)
        hour_end = hour_start + timedelta(hours=1)
        
        views = PageView.query.filter(
            PageView.website_id == website_id,
            PageView.timestamp >= hour_start,
            PageView.timestamp < hour_end
        ).count()
        
        hourly_data.append({
            'hour': hour,
            'views': views
        })
    
    return hourly_data

def get_popular_pages_data(website_id, limit=10):
    """获取热门页面数据"""
    return PageView.get_popular_pages(website_id, limit)

def get_traffic_sources_data(website_id, limit=10):
    """获取流量来源数据"""
    return PageView.get_traffic_sources(website_id, limit)

def get_browser_stats_data(website_id):
    """获取浏览器统计数据（优化版）"""
    from sqlalchemy import func
    from user_agents import parse
    
    # 单个查询获取所有user_agent数据和计数
    user_agent_stats = db.session.query(
        Session.user_agent,
        func.count(Session.id).label('count')
    ).filter_by(
        website_id=website_id
    ).group_by(
        Session.user_agent
    ).all()
    
    browser_count = {}
    os_count = {}
    
    for user_agent, count in user_agent_stats:
        if user_agent:
            try:
                ua = parse(user_agent)
                browser = ua.browser.family if ua.browser.family else 'Unknown'
                os = ua.os.family if ua.os.family else 'Unknown'
                
                browser_count[browser] = browser_count.get(browser, 0) + count
                os_count[os] = os_count.get(os, 0) + count
            except:
                browser_count['Unknown'] = browser_count.get('Unknown', 0) + count
                os_count['Unknown'] = os_count.get('Unknown', 0) + count
        else:
            browser_count['Unknown'] = browser_count.get('Unknown', 0) + count
            os_count['Unknown'] = os_count.get('Unknown', 0) + count
    
    return {
        'browsers': [{'name': k, 'count': v} for k, v in sorted(browser_count.items(), key=lambda x: x[1], reverse=True)[:10]],
        'operating_systems': [{'name': k, 'count': v} for k, v in sorted(os_count.items(), key=lambda x: x[1], reverse=True)[:10]]
    }