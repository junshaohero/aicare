from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from functools import wraps
from app import db
from app.models.website import Website
from app.models.session import Session
from app.models.page_view import PageView
from datetime import datetime
import json
import re
from urllib.parse import urlparse, parse_qs

# 创建API蓝图
api_bp = Blueprint('api', __name__, url_prefix='/api')

# API认证装饰器
def api_auth_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # 检查API密钥或登录状态
        api_key = request.headers.get('X-API-Key')
        if api_key:
            # 验证API密钥
            website = Website.query.filter_by(api_key=api_key, is_active=True).first()
            if not website:
                return jsonify({'error': '无效的API密钥'}), 401
            request.website = website
        elif current_user.is_authenticated:
            # 使用登录用户
            pass
        else:
            return jsonify({'error': '需要认证'}), 401
        return f(*args, **kwargs)
    return decorated_function

@api_bp.route('/track', methods=['POST'])
def track():
    """数据采集API"""
    try:
        # 获取请求数据
        data = request.get_json()
        if not data:
            return jsonify({'error': '无效的请求数据'}), 400
        
        # 必需字段
        tracking_code = data.get('tracking_code')
        page_url = data.get('page_url')
        page_title = data.get('page_title', '')
        
        if not tracking_code or not page_url:
            return jsonify({'error': '缺少必需参数'}), 400
        
        # 更严格的URL验证
        from urllib.parse import urlparse
        try:
            parsed_url = urlparse(page_url)
            if not parsed_url.scheme or parsed_url.scheme not in ['http', 'https']:
                return jsonify({'error': '无效的URL协议'}), 400
            if not parsed_url.netloc:
                return jsonify({'error': '无效的URL域名'}), 400
            # 防止SSRF攻击
            if parsed_url.netloc.lower() in ['localhost', '127.0.0.1', '0.0.0.0']:
                return jsonify({'error': '不允许访问本地地址'}), 400
        except Exception:
            return jsonify({'error': '无效的URL格式'}), 400
        
        # 限制字段长度
        if len(page_url) > 2000:
            return jsonify({'error': 'URL过长'}), 400
        if len(page_title) > 500:
            page_title = page_title[:500]
        
        # 验证跟踪代码
        website = Website.query.filter_by(tracking_code=tracking_code, is_active=True).first()
        if not website:
            return jsonify({'error': '无效的跟踪代码'}), 404
        
        # 安全获取客户端IP
        ip_address = request.remote_addr
        # 只在信任的代理环境下使用 X-Forwarded-For
        if current_app.config.get('TRUSTED_PROXY'):
            forwarded_for = request.headers.get('X-Forwarded-For')
            if forwarded_for:
                # 获取第一个IP并验证
                ip_address = forwarded_for.split(',')[0].strip()
                # 验证IP格式
                import ipaddress
                try:
                    ipaddress.ip_address(ip_address)
                except ValueError:
                    ip_address = request.remote_addr
        
        user_agent = request.headers.get('User-Agent', '')
        referrer = data.get('referrer', '')
        
        # 会话管理
        session_id = data.get('session_id')
        session = None
        
        if session_id:
            # 查找现有会话 - 修复类型不匹配问题
            try:
                session_id = int(session_id)
                session = Session.query.filter_by(
                    id=session_id,
                    website_id=website.id
                ).first()
            except (ValueError, TypeError):
                session = None
        
        if not session:
            # 创建新会话
            session = Session(
                website_id=website.id,
                ip_address=ip_address,
                user_agent=user_agent,
                start_time=datetime.utcnow()
            )
            db.session.add(session)
            db.session.flush()  # 获取session.id
        
        # 记录页面浏览
        page_view = PageView(
            website_id=website.id,
            session_id=session.id,
            page_url=page_url,
            page_title=page_title,
            referrer=referrer,
            timestamp=datetime.utcnow()
        )
        db.session.add(page_view)
        
        # 更新会话信息
        session.add_page_view()
        session.end_time = datetime.utcnow()
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'session_id': session.id,
            'page_view_id': page_view.id
        })
        
    except Exception as e:
        db.session.rollback()
        # 不要暴露具体错误信息
        current_app.logger.error(f'数据采集错误: {str(e)}')
        return jsonify({'error': '服务器内部错误'}), 500

@api_bp.route('/track/event', methods=['POST'])
def track_event():
    """事件跟踪API"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': '无效的请求数据'}), 400
        
        tracking_code = data.get('tracking_code')
        event_name = data.get('event_name')
        event_data = data.get('event_data', {})
        
        if not tracking_code or not event_name:
            return jsonify({'error': '缺少必需参数'}), 400
        
        # 验证跟踪代码
        website = Website.query.filter_by(tracking_code=tracking_code, is_active=True).first()
        if not website:
            return jsonify({'error': '无效的跟踪代码'}), 404
        
        # 这里可以扩展事件跟踪功能
        # 目前只记录到日志
        current_app.logger.info(f'事件跟踪 - 网站: {website.name}, 事件: {event_name}, 数据: {event_data}')
        
        return jsonify({'success': True})
        
    except Exception as e:
        current_app.logger.error(f'事件跟踪错误: {e}')
        return jsonify({'error': '服务器内部错误'}), 500

@api_bp.route('/track/time', methods=['POST'])
def track_time():
    """页面停留时间跟踪API"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'error': '无效的请求数据'}), 400
        
        page_view_id = data.get('page_view_id')
        time_on_page = data.get('time_on_page')
        
        if not page_view_id or time_on_page is None:
            return jsonify({'error': '缺少必需参数'}), 400
        
        # 查找页面浏览记录
        page_view = PageView.query.get(page_view_id)
        if not page_view:
            return jsonify({'error': '页面浏览记录不存在'}), 404
        
        # PageView没有set_time_on_page方法，直接记录到日志
        current_app.logger.info(f'页面停留时间: {page_view_id} - {time_on_page}秒')
        # 可以添加一个字段来存储这个数据
        db.session.commit()
        
        return jsonify({'success': True})
        
    except Exception as e:
        db.session.rollback()
        current_app.logger.error(f'时间跟踪错误: {e}')
        return jsonify({'error': '服务器内部错误'}), 500

@api_bp.route('/website/<int:website_id>/stats', methods=['GET'])
@api_auth_required
def website_stats(website_id):
    """获取网站统计数据API（需要认证）"""
    # 验证网站所有权
    if hasattr(request, 'website'):
        website = request.website
        if website.id != website_id:
            return jsonify({'error': '无权访问该网站'}), 403
    else:
        website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
        if not website:
            return jsonify({'error': '网站不存在或无权访问'}), 404
    
    stats = {
        'total_views': website.get_total_views(),
        'unique_visitors': website.get_unique_visitors(),
        'bounce_rate': website.get_bounce_rate(),
        'avg_session_duration': website.get_avg_session_duration()
    }
    
    return jsonify(stats)

@api_bp.route('/website/<int:website_id>/popular-pages', methods=['GET'])
@api_auth_required
def popular_pages(website_id):
    """获取热门页面API"""
    # 验证网站所有权
    if hasattr(request, 'website'):
        website = request.website
        if website.id != website_id:
            return jsonify({'error': '无权访问该网站'}), 403
    else:
        website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
        if not website:
            return jsonify({'error': '网站不存在或无权访问'}), 404
    
    limit = request.args.get('limit', 10, type=int)
    pages = PageView.get_popular_pages(website_id, limit)
    
    return jsonify(pages)

@api_bp.route('/website/<int:website_id>/traffic-sources', methods=['GET'])
@api_auth_required
def traffic_sources(website_id):
    """获取流量来源API"""
    # 验证网站所有权
    if hasattr(request, 'website'):
        website = request.website
        if website.id != website_id:
            return jsonify({'error': '无权访问该网站'}), 403
    else:
        website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
        if not website:
            return jsonify({'error': '网站不存在或无权访问'}), 404
    
    limit = request.args.get('limit', 10, type=int)
    sources = PageView.get_traffic_sources(website_id, limit)
    
    return jsonify(sources)

@api_bp.route('/website/<int:website_id>/realtime', methods=['GET'])
@api_auth_required
def realtime_stats(website_id):
    """获取实时统计数据API"""
    # 验证网站所有权
    if hasattr(request, 'website'):
        website = request.website
        if website.id != website_id:
            return jsonify({'error': '无权访问该网站'}), 403
    else:
        website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
        if not website:
            return jsonify({'error': '网站不存在或无权访问'}), 404
    
    # 获取最近5分钟的数据
    from datetime import timedelta
    five_minutes_ago = datetime.utcnow() - timedelta(minutes=5)
    
    # 实时访客数（最近5分钟有活动的会话）
    active_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.end_time >= five_minutes_ago
    ).count()
    
    # 最近5分钟的页面浏览
    recent_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= five_minutes_ago
    ).count()
    
    # 最新的页面浏览记录
    latest_views = PageView.query.filter_by(
        website_id=website_id
    ).order_by(
        PageView.timestamp.desc()
    ).limit(5).all()
    
    latest_views_data = [{
        'page_url': view.page_url,
        'page_title': view.page_title,
        'timestamp': view.timestamp.isoformat(),
        'referrer_domain': view.get_referrer_domain()
    } for view in latest_views]
    
    return jsonify({
        'active_visitors': active_sessions,
        'recent_views': recent_views,
        'latest_views': latest_views_data,
        'timestamp': datetime.utcnow().isoformat()
    })

@api_bp.route('/js/tracker.js', methods=['GET'])
def tracker_js():
    """返回JavaScript跟踪代码"""
    tracking_code = request.args.get('code')
    if not tracking_code:
        return 'console.error("Missing tracking code");', 400, {'Content-Type': 'application/javascript'}
    
    # 验证跟踪代码
    website = Website.query.filter_by(tracking_code=tracking_code, is_active=True).first()
    if not website:
        return 'console.error("Invalid tracking code");', 404, {'Content-Type': 'application/javascript'}
    
    # 生成JavaScript跟踪代码
    js_code = f'''
(function() {{
    var trackingCode = '{tracking_code}';
    var apiUrl = '{request.url_root}api';
    var sessionId = null;
    var currentPageViewId = null;
    var startTime = Date.now();
    
    // 发送页面浏览数据
    function trackPageView() {{
        var data = {{
            tracking_code: trackingCode,
            page_url: window.location.href,
            page_title: document.title,
            referrer: document.referrer,
            session_id: sessionId
        }};
        
        fetch(apiUrl + '/track', {{
            method: 'POST',
            headers: {{
                'Content-Type': 'application/json'
            }},
            body: JSON.stringify(data)
        }})
        .then(response => response.json())
        .then(result => {{
            if (result.success) {{
                sessionId = result.session_id;
                currentPageViewId = result.page_view_id;
            }}
        }})
        .catch(error => console.error('Tracking error:', error));
    }}
    
    // 发送停留时间
    function trackTimeOnPage() {{
        if (currentPageViewId) {{
            var timeOnPage = Math.round((Date.now() - startTime) / 1000);
            
            fetch(apiUrl + '/track/time', {{
                method: 'POST',
                headers: {{
                    'Content-Type': 'application/json'
                }},
                body: JSON.stringify({{
                    page_view_id: currentPageViewId,
                    time_on_page: timeOnPage
                }})
            }});
        }}
    }}
    
    // 页面加载时跟踪
    if (document.readyState === 'loading') {{
        document.addEventListener('DOMContentLoaded', trackPageView);
    }} else {{
        trackPageView();
    }}
    
    // 页面卸载时发送停留时间
    window.addEventListener('beforeunload', trackTimeOnPage);
    
    // 页面隐藏时发送停留时间（移动端）
    document.addEventListener('visibilitychange', function() {{
        if (document.hidden) {{
            trackTimeOnPage();
        }}
    }});
    
    // 暴露事件跟踪函数
    window.analytics = {{
        track: function(eventName, eventData) {{
            fetch(apiUrl + '/track/event', {{
                method: 'POST',
                headers: {{
                    'Content-Type': 'application/json'
                }},
                body: JSON.stringify({{
                    tracking_code: trackingCode,
                    event_name: eventName,
                    event_data: eventData || {{}}
                }})
            }});
        }}
    }};
}})();
'''
    
    return js_code, 200, {'Content-Type': 'application/javascript'}

@api_bp.errorhandler(404)
def api_not_found(error):
    return jsonify({'error': 'API端点不存在'}), 404

@api_bp.errorhandler(500)
def api_internal_error(error):
    return jsonify({'error': '服务器内部错误'}), 500