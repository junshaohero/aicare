from flask import Blueprint, render_template, request, flash, redirect, url_for, jsonify
from flask_login import login_required, current_user
from app import db
from app.models.website import Website
from app.models.page_view import PageView
from app.models.session import Session
import re
from urllib.parse import urlparse

# 创建网站管理蓝图
websites_bp = Blueprint('websites', __name__, url_prefix='/websites')

@websites_bp.route('/')
@login_required
def index():
    """网站列表"""
    page = request.args.get('page', 1, type=int)
    per_page = 10
    
    websites = Website.query.filter_by(
        user_id=current_user.id
    ).order_by(
        Website.created_at.desc()
    ).paginate(
        page=page, 
        per_page=per_page, 
        error_out=False
    )
    
    # 为每个网站添加统计属性
    for website in websites.items:
        website.total_views = website.get_total_views()
        website.unique_visitors = website.get_unique_visitors()
        website.bounce_rate = website.get_bounce_rate()
        website.avg_duration = website.get_avg_session_duration()
    
    return render_template('websites/list.html', websites=websites)

@websites_bp.route('/add', methods=['GET', 'POST'])
@login_required
def add():
    """添加网站"""
    # 检查用户是否可以添加更多网站
    if not current_user.can_add_website():
        flash('您已达到网站数量上限', 'error')
        return redirect(url_for('websites.index'))
    
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        url = request.form.get('url', '').strip()
        description = request.form.get('description', '').strip()
        
        # 验证输入
        errors = []
        
        if not name:
            errors.append('请输入网站名称')
        elif len(name) < 2:
            errors.append('网站名称至少需要2个字符')
        
        if not url:
            errors.append('请输入网站URL')
        else:
            # 更严格的URL验证
            if not url.startswith(('http://', 'https://')):
                url = 'https://' + url
            
            try:
                parsed = urlparse(url)
                if not parsed.netloc:
                    errors.append('请输入有效的网站URL')
                elif not parsed.scheme in ['http', 'https']:
                    errors.append('只支持HTTP和HTTPS协议')
                # 防止SSRF攻击
                elif parsed.netloc.lower() in ['localhost', '127.0.0.1', '0.0.0.0']:
                    errors.append('不允许添加本地地址')
                # 验证域名格式
                elif not re.match(r'^[a-zA-Z0-9][a-zA-Z0-9-_.]*[a-zA-Z0-9]$', parsed.netloc.split(':')[0]):
                    errors.append('无效的域名格式')
            except Exception as e:
                errors.append('请输入有效的网站URL')
        
        # 检查URL是否已存在
        if url and Website.query.filter_by(user_id=current_user.id, url=url).first():
            errors.append('该网站URL已存在')
        
        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template('websites/add.html')
        
        # 创建网站
        try:
            website = Website(
                user_id=current_user.id,
                name=name,
                url=url,
                description=description
            )
            
            db.session.add(website)
            db.session.commit()
            
            flash(f'网站 "{name}" 添加成功！', 'success')
            return redirect(url_for('websites.detail', id=website.id))
            
        except Exception as e:
            db.session.rollback()
            flash('添加网站失败，请稍后重试', 'error')
    
    return render_template('websites/add.html')

@websites_bp.route('/<int:id>')
@login_required
def detail(id):
    """网站详情"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    # 获取基础统计数据
    total_views = website.get_total_views()
    unique_visitors = website.get_unique_visitors()
    bounce_rate = website.get_bounce_rate()
    avg_duration = website.get_avg_session_duration()
    
    # 获取最近的页面浏览记录
    recent_views = PageView.query.filter_by(
        website_id=website.id
    ).order_by(
        PageView.timestamp.desc()
    ).limit(10).all()
    
    return render_template('websites/detail.html',
                         website=website,
                         total_views=total_views,
                         unique_visitors=unique_visitors,
                         bounce_rate=bounce_rate,
                         avg_duration=avg_duration,
                         recent_views=recent_views)

@websites_bp.route('/<int:id>/edit', methods=['GET', 'POST'])
@login_required
def edit(id):
    """编辑网站"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        url = request.form.get('url', '').strip()
        description = request.form.get('description', '').strip()
        is_active = bool(request.form.get('is_active'))
        
        # 验证输入
        errors = []
        
        if not name:
            errors.append('请输入网站名称')
        elif len(name) < 2:
            errors.append('网站名称至少需要2个字符')
        
        if not url:
            errors.append('请输入网站URL')
        else:
            # 更严格的URL验证
            if not url.startswith(('http://', 'https://')):
                url = 'https://' + url
            
            try:
                parsed = urlparse(url)
                if not parsed.netloc:
                    errors.append('请输入有效的网站URL')
                elif not parsed.scheme in ['http', 'https']:
                    errors.append('只支持HTTP和HTTPS协议')
                # 防止SSRF攻击
                elif parsed.netloc.lower() in ['localhost', '127.0.0.1', '0.0.0.0']:
                    errors.append('不允许添加本地地址')
                # 验证域名格式
                elif not re.match(r'^[a-zA-Z0-9][a-zA-Z0-9-_.]*[a-zA-Z0-9]$', parsed.netloc.split(':')[0]):
                    errors.append('无效的域名格式')
            except Exception as e:
                errors.append('请输入有效的网站URL')
        
        # 检查URL是否已存在（排除当前网站）
        if url:
            existing = Website.query.filter(
                Website.user_id == current_user.id,
                Website.url == url,
                Website.id != website.id
            ).first()
            if existing:
                errors.append('该网站URL已存在')
        
        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template('websites/edit.html', website=website)
        
        # 更新网站信息
        try:
            website.name = name
            website.url = url
            website.description = description
            website.is_active = is_active
            
            db.session.commit()
            
            flash(f'网站 "{name}" 更新成功！', 'success')
            return redirect(url_for('websites.detail', id=website.id))
            
        except Exception as e:
            db.session.rollback()
            flash('更新网站失败，请稍后重试', 'error')
    
    return render_template('websites/edit.html', website=website)

@websites_bp.route('/<int:id>/delete', methods=['POST'])
@login_required
def delete(id):
    """删除网站"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    try:
        # 删除相关的页面浏览记录
        PageView.query.filter_by(website_id=website.id).delete()
        
        # 删除相关的会话记录
        Session.query.filter_by(website_id=website.id).delete()
        
        # 删除网站
        db.session.delete(website)
        db.session.commit()
        
        flash(f'网站 "{website.name}" 已删除', 'success')
        
    except Exception as e:
        db.session.rollback()
        flash('删除网站失败，请稍后重试', 'error')
    
    return redirect(url_for('websites.index'))

@websites_bp.route('/<int:id>/tracking-code')
@login_required
def tracking_code(id):
    """获取跟踪代码"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    return render_template('websites/tracking_code.html', website=website)

@websites_bp.route('/<int:id>/regenerate-code', methods=['POST'])
@login_required
def regenerate_code(id):
    """重新生成跟踪代码"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    try:
        # 生成新的跟踪代码
        website.tracking_code = website.generate_tracking_code()
        db.session.commit()
        
        flash('跟踪代码已重新生成', 'success')
        
    except Exception as e:
        db.session.rollback()
        flash('重新生成跟踪代码失败，请稍后重试', 'error')
    
    return redirect(url_for('websites.tracking_code', id=website.id))

@websites_bp.route('/<int:id>/analytics')
@login_required
def analytics(id):
    """网站分析页面"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    return render_template('websites/analytics.html', website=website)

@websites_bp.route('/api/<int:id>/stats')
@login_required
def api_stats(id):
    """获取网站统计数据API"""
    website = Website.query.filter_by(id=id, user_id=current_user.id).first_or_404()
    
    stats = {
        'total_views': website.get_total_views(),
        'unique_visitors': website.get_unique_visitors(),
        'bounce_rate': website.get_bounce_rate(),
        'avg_session_duration': website.get_avg_session_duration()
    }
    
    return jsonify(stats)

@websites_bp.route('/check-url', methods=['POST'])
@login_required
def check_url():
    """检查URL是否可用（AJAX）"""
    url = request.json.get('url', '').strip()
    website_id = request.json.get('website_id')  # 编辑时排除当前网站
    
    if not url:
        return jsonify({'available': False, 'message': '请输入网站URL'})
    
    # 添加协议前缀
    if not url.startswith(('http://', 'https://')):
        url = 'https://' + url
    
    # 验证URL格式
    try:
        parsed = urlparse(url)
        if not parsed.netloc:
            return jsonify({'available': False, 'message': '请输入有效的网站URL'})
    except:
        return jsonify({'available': False, 'message': '请输入有效的网站URL'})
    
    # 检查URL是否已存在
    query = Website.query.filter_by(user_id=current_user.id, url=url)
    if website_id:
        query = query.filter(Website.id != website_id)
    
    existing = query.first()
    if existing:
        return jsonify({'available': False, 'message': '该网站URL已存在'})
    
    return jsonify({'available': True, 'message': 'URL可用', 'formatted_url': url})