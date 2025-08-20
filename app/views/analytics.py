from flask import Blueprint, render_template, request, jsonify, flash, redirect, url_for
from flask_login import login_required, current_user
from app import db
from app.models.website import Website
from app.models.session import Session
from app.models.page_view import PageView
from app.models.report import Report
from datetime import datetime, timedelta
from sqlalchemy import func, desc
import json

# 创建分析蓝图
analytics_bp = Blueprint('analytics', __name__, url_prefix='/analytics')

@analytics_bp.route('/')
@login_required
def index():
    """分析首页"""
    # 获取用户的网站列表
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    return render_template('analytics/index.html', websites=websites)

@analytics_bp.route('/website/<int:website_id>')
@login_required
def website_analytics(website_id):
    """网站分析页面"""
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first_or_404()
    
    # 获取时间范围参数并验证
    days = request.args.get('days', 30, type=int)
    if days not in [7, 30, 90]:
        days = 30
    # 额外验证防止极端值
    if days < 1 or days > 365:
        days = 30
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # 基础统计数据
    total_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= start_date
    ).count()
    
    unique_visitors = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= start_date
    ).count()
    
    # 跳出率计算
    total_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= start_date
    ).count()
    
    bounce_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= start_date,
        Session.page_count == 1
    ).count()
    
    bounce_rate = (bounce_sessions / total_sessions * 100) if total_sessions > 0 else 0
    
    # 平均会话时长
    sessions_with_duration = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time >= start_date,
        Session.end_time.isnot(None)
    ).all()
    
    if sessions_with_duration:
        total_duration = sum([s.get_duration() for s in sessions_with_duration])
        avg_duration = total_duration / len(sessions_with_duration)
    else:
        avg_duration = 0
    
    stats = {
        'total_views': total_views,
        'unique_visitors': unique_visitors,
        'bounce_rate': round(bounce_rate, 1),
        'avg_duration': round(avg_duration, 1)
    }
    
    return render_template('analytics/website.html', 
                         website=website, 
                         stats=stats, 
                         days=days)

@analytics_bp.route('/api/website/<int:website_id>/chart-data')
@login_required
def chart_data(website_id):
    """获取图表数据API"""
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first_or_404()
    
    chart_type = request.args.get('type', 'daily')
    # 验证chart_type
    if chart_type not in ['daily', 'hourly', 'pages', 'sources']:
        return jsonify({'error': '无效的图表类型'}), 400
    
    days = request.args.get('days', 30, type=int)
    # 验证days参数
    if days < 1 or days > 365:
        days = 30
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    if chart_type == 'daily':
        # 每日访问量数据
        daily_data = db.session.query(
            func.date(PageView.timestamp).label('date'),
            func.count(PageView.id).label('views'),
            func.count(func.distinct(PageView.session_id)).label('visitors')
        ).filter(
            PageView.website_id == website_id,
            PageView.timestamp >= start_date
        ).group_by(
            func.date(PageView.timestamp)
        ).order_by('date').all()
        
        # 填充缺失的日期
        date_range = []
        current_date = start_date.date()
        end_date = datetime.utcnow().date()
        
        while current_date <= end_date:
            date_range.append(current_date)
            current_date += timedelta(days=1)
        
        # 创建数据字典
        data_dict = {row.date: {'views': row.views, 'visitors': row.visitors} for row in daily_data}
        
        # 构建完整数据
        chart_data = {
            'labels': [date.strftime('%Y-%m-%d') for date in date_range],
            'datasets': [
                {
                    'label': '页面浏览量',
                    'data': [data_dict.get(date, {'views': 0})['views'] for date in date_range],
                    'borderColor': 'rgb(75, 192, 192)',
                    'backgroundColor': 'rgba(75, 192, 192, 0.2)',
                    'tension': 0.1
                },
                {
                    'label': '独立访客',
                    'data': [data_dict.get(date, {'visitors': 0})['visitors'] for date in date_range],
                    'borderColor': 'rgb(255, 99, 132)',
                    'backgroundColor': 'rgba(255, 99, 132, 0.2)',
                    'tension': 0.1
                }
            ]
        }
        
    elif chart_type == 'hourly':
        # 每小时访问量数据（最近24小时）
        start_time = datetime.utcnow() - timedelta(hours=24)
        
        hourly_data = db.session.query(
            func.extract('hour', PageView.timestamp).label('hour'),
            func.count(PageView.id).label('views')
        ).filter(
            PageView.website_id == website_id,
            PageView.timestamp >= start_time
        ).group_by(
            func.extract('hour', PageView.timestamp)
        ).order_by('hour').all()
        
        # 创建24小时数据
        hour_data = {int(row.hour): row.views for row in hourly_data}
        
        chart_data = {
            'labels': [f'{i:02d}:00' for i in range(24)],
            'datasets': [{
                'label': '页面浏览量',
                'data': [hour_data.get(i, 0) for i in range(24)],
                'borderColor': 'rgb(54, 162, 235)',
                'backgroundColor': 'rgba(54, 162, 235, 0.2)',
                'tension': 0.1
            }]
        }
        
    elif chart_type == 'pages':
        # 热门页面数据
        page_data = db.session.query(
            PageView.page_url,
            func.count(PageView.id).label('views')
        ).filter(
            PageView.website_id == website_id,
            PageView.timestamp >= start_date
        ).group_by(
            PageView.page_url
        ).order_by(
            desc('views')
        ).limit(10).all()
        
        chart_data = {
            'labels': [row.page_url for row in page_data],
            'datasets': [{
                'label': '页面浏览量',
                'data': [row.views for row in page_data],
                'backgroundColor': [
                    'rgba(255, 99, 132, 0.8)',
                    'rgba(54, 162, 235, 0.8)',
                    'rgba(255, 205, 86, 0.8)',
                    'rgba(75, 192, 192, 0.8)',
                    'rgba(153, 102, 255, 0.8)',
                    'rgba(255, 159, 64, 0.8)',
                    'rgba(199, 199, 199, 0.8)',
                    'rgba(83, 102, 255, 0.8)',
                    'rgba(255, 99, 255, 0.8)',
                    'rgba(99, 255, 132, 0.8)'
                ]
            }]
        }
        
    elif chart_type == 'sources':
        # 流量来源数据
        source_data = db.session.query(
            func.coalesce(PageView.referrer, '直接访问').label('source'),
            func.count(PageView.id).label('views')
        ).filter(
            PageView.website_id == website_id,
            PageView.timestamp >= start_date
        ).group_by(
            'source'
        ).order_by(
            desc('views')
        ).limit(10).all()
        
        # 处理来源数据
        processed_sources = []
        for row in source_data:
            source = row.source
            if source and source != '直接访问':
                try:
                    from urllib.parse import urlparse
                    domain = urlparse(source).netloc
                    if domain:
                        source = domain
                except:
                    pass
            processed_sources.append((source, row.views))
        
        chart_data = {
            'labels': [item[0] for item in processed_sources],
            'datasets': [{
                'label': '访问量',
                'data': [item[1] for item in processed_sources],
                'backgroundColor': [
                    'rgba(255, 99, 132, 0.8)',
                    'rgba(54, 162, 235, 0.8)',
                    'rgba(255, 205, 86, 0.8)',
                    'rgba(75, 192, 192, 0.8)',
                    'rgba(153, 102, 255, 0.8)',
                    'rgba(255, 159, 64, 0.8)',
                    'rgba(199, 199, 199, 0.8)',
                    'rgba(83, 102, 255, 0.8)',
                    'rgba(255, 99, 255, 0.8)',
                    'rgba(99, 255, 132, 0.8)'
                ]
            }]
        }
        
    else:
        return jsonify({'error': '无效的图表类型'}), 400
    
    return jsonify(chart_data)

@analytics_bp.route('/api/website/<int:website_id>/realtime')
@login_required
def realtime_data(website_id):
    """获取实时数据API"""
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first_or_404()
    
    # 获取最近5分钟的数据
    five_minutes_ago = datetime.utcnow() - timedelta(minutes=5)
    
    # 实时访客数
    active_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.end_time >= five_minutes_ago
    ).count()
    
    # 最近5分钟的页面浏览
    recent_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= five_minutes_ago
    ).count()
    
    # 今日总访问量
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= today_start
    ).count()
    
    # 最新的页面浏览记录
    latest_views = PageView.query.filter_by(
        website_id=website_id
    ).order_by(
        PageView.timestamp.desc()
    ).limit(5).all()
    
    latest_views_data = []
    for view in latest_views:
        latest_views_data.append({
            'page_url': view.page_url,
            'page_title': view.page_title or view.get_page_path(),
            'timestamp': view.timestamp.strftime('%H:%M:%S'),
            'referrer_domain': view.get_referrer_domain() or '直接访问'
        })
    
    return jsonify({
        'active_visitors': active_sessions,
        'recent_views': recent_views,
        'today_views': today_views,
        'latest_views': latest_views_data,
        'timestamp': datetime.utcnow().strftime('%H:%M:%S')
    })

@analytics_bp.route('/reports')
@login_required
def reports():
    """报告列表页面"""
    # 获取用户的报告
    reports = Report.query.filter_by(user_id=current_user.id).order_by(
        Report.created_at.desc()
    ).all()
    
    # 获取用户的网站列表
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    
    return render_template('analytics/reports.html', reports=reports, websites=websites)

@analytics_bp.route('/reports/generate', methods=['POST'])
@login_required
def generate_report():
    """生成报告"""
    website_id = request.form.get('website_id', type=int)
    report_type = request.form.get('report_type')
    report_name = request.form.get('report_name')
    
    if not all([website_id, report_type, report_name]):
        flash('请填写所有必需字段', 'error')
        return redirect(url_for('analytics.reports'))
    
    # 验证网站所有权
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
    if not website:
        flash('网站不存在或无权限', 'error')
        return redirect(url_for('analytics.reports'))
    
    try:
        # 生成报告数据
        if report_type == 'overview':
            report_data = Report.generate_overview_report(website_id)
        elif report_type == 'traffic':
            report_data = Report.generate_traffic_report(website_id)
        else:
            flash('无效的报告类型', 'error')
            return redirect(url_for('analytics.reports'))
        
        # 创建报告记录
        report = Report(
            website_id=website_id,
            user_id=current_user.id,
            name=report_name,
            report_type=report_type
        )
        report.set_data(report_data)
        
        db.session.add(report)
        db.session.commit()
        
        flash('报告生成成功', 'success')
        
    except Exception as e:
        db.session.rollback()
        flash(f'报告生成失败: {str(e)}', 'error')
    
    return redirect(url_for('analytics.reports'))

@analytics_bp.route('/reports/<int:report_id>')
@login_required
def view_report(report_id):
    """查看报告"""
    report = Report.query.filter_by(id=report_id, user_id=current_user.id).first_or_404()
    return render_template('analytics/report_detail.html', report=report)

@analytics_bp.route('/reports/<int:report_id>/delete', methods=['POST'])
@login_required
def delete_report(report_id):
    """删除报告"""
    report = Report.query.filter_by(id=report_id, user_id=current_user.id).first_or_404()
    
    try:
        db.session.delete(report)
        db.session.commit()
        flash('报告删除成功', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'删除失败: {str(e)}', 'error')
    
    return redirect(url_for('analytics.reports'))

@analytics_bp.route('/export/<int:website_id>')
@login_required
def export_data(website_id):
    """导出数据"""
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first_or_404()
    
    export_format = request.args.get('format', 'csv')
    days = request.args.get('days', 30, type=int)
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # 获取页面浏览数据
    page_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp >= start_date
    ).order_by(PageView.timestamp.desc()).all()
    
    if export_format == 'csv':
        import csv
        from io import StringIO
        
        output = StringIO()
        writer = csv.writer(output)
        
        # 写入标题行
        writer.writerow(['时间', '页面URL', '页面标题', '来源', '停留时间(秒)'])
        
        # 写入数据行
        for view in page_views:
            writer.writerow([
                view.timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                view.page_url,
                view.page_title or '',
                view.referrer or '直接访问',
                0  # PageView没有time_on_page属性
            ])
        
        output.seek(0)
        
        from flask import Response
        return Response(
            output.getvalue(),
            mimetype='text/csv',
            headers={
                'Content-Disposition': f'attachment; filename={website.name}_data_{datetime.utcnow().strftime("%Y%m%d")}.csv'
            }
        )
    
    elif export_format == 'json':
        data = [view.to_dict() for view in page_views]
        
        from flask import Response
        return Response(
            json.dumps(data, indent=2, default=str),
            mimetype='application/json',
            headers={
                'Content-Disposition': f'attachment; filename={website.name}_data_{datetime.utcnow().strftime("%Y%m%d")}.json'
            }
        )
    
    else:
        flash('不支持的导出格式', 'error')
        return redirect(url_for('analytics.website_analytics', website_id=website_id))