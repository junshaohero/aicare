from flask import Blueprint, render_template, request, jsonify, flash, redirect, url_for, send_file
from flask_login import login_required, current_user
from app import db
from app.models.website import Website
from app.models.report import Report
from app.models.page_view import PageView
from app.models.session import Session
from datetime import datetime, timedelta
from sqlalchemy import func, desc
import json
import csv
import io
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.units import inch

# 创建报告蓝图
reports_bp = Blueprint('reports', __name__, url_prefix='/reports')

@reports_bp.route('/')
@login_required
def index():
    """报告列表页面"""
    # 获取用户的报告
    reports = Report.query.filter_by(user_id=current_user.id).order_by(
        Report.created_at.desc()
    ).all()
    
    # 获取用户的网站列表
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    
    return render_template('reports/list.html', reports=reports, websites=websites)

@reports_bp.route('/create')
@login_required
def create():
    """创建报告页面"""
    websites = Website.query.filter_by(user_id=current_user.id, is_active=True).all()
    # 创建报告页面 - 如果模板不存在，使用list.html
    return render_template('reports/list.html', websites=websites, create_mode=True)

@reports_bp.route('/generate', methods=['POST'])
@login_required
def generate():
    """生成报告"""
    website_id = request.form.get('website_id', type=int)
    report_type = request.form.get('report_type')
    report_name = request.form.get('report_name')
    date_range = request.form.get('date_range', '30')
    
    if not all([website_id, report_type, report_name]):
        flash('请填写所有必需字段', 'error')
        return redirect(url_for('reports.create'))
    
    # 验证网站所有权
    website = Website.query.filter_by(id=website_id, user_id=current_user.id).first()
    if not website:
        flash('网站不存在或无权限', 'error')
        return redirect(url_for('reports.create'))
    
    try:
        # 计算日期范围
        days = int(date_range)
        start_date = datetime.utcnow() - timedelta(days=days)
        end_date = datetime.utcnow()
        
        # 生成报告数据
        if report_type == 'overview':
            report_data = generate_overview_report(website_id, start_date, end_date)
        elif report_type == 'traffic':
            report_data = generate_traffic_report(website_id, start_date, end_date)
        elif report_type == 'pages':
            report_data = generate_pages_report(website_id, start_date, end_date)
        elif report_type == 'sources':
            report_data = generate_sources_report(website_id, start_date, end_date)
        elif report_type == 'behavior':
            report_data = generate_behavior_report(website_id, start_date, end_date)
        else:
            flash('无效的报告类型', 'error')
            return redirect(url_for('reports.create'))
        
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
        return redirect(url_for('reports.view', report_id=report.id))
        
    except Exception as e:
        db.session.rollback()
        flash(f'报告生成失败: {str(e)}', 'error')
        return redirect(url_for('reports.create'))

@reports_bp.route('/<int:report_id>')
@login_required
def view(report_id):
    """查看报告"""
    report = Report.query.filter_by(id=report_id, user_id=current_user.id).first_or_404()
    return render_template('reports/view.html', report=report)

@reports_bp.route('/<int:report_id>/delete', methods=['POST'])
@login_required
def delete(report_id):
    """删除报告"""
    report = Report.query.filter_by(id=report_id, user_id=current_user.id).first_or_404()
    
    try:
        db.session.delete(report)
        db.session.commit()
        flash('报告删除成功', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'删除失败: {str(e)}', 'error')
    
    return redirect(url_for('reports.index'))

@reports_bp.route('/<int:report_id>/export/<format>')
@login_required
def export(report_id, format):
    """导出报告"""
    report = Report.query.filter_by(id=report_id, user_id=current_user.id).first_or_404()
    
    if format == 'pdf':
        return export_pdf(report)
    elif format == 'csv':
        return export_csv(report)
    elif format == 'json':
        return export_json(report)
    else:
        flash('不支持的导出格式', 'error')
        return redirect(url_for('reports.view', report_id=report_id))

def generate_overview_report(website_id, start_date, end_date):
    """生成概览报告"""
    # 基础统计
    total_views = PageView.query.filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).count()
    
    unique_visitors = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time.between(start_date, end_date)
    ).count()
    
    # 跳出率
    total_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time.between(start_date, end_date)
    ).count()
    
    bounce_sessions = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time.between(start_date, end_date),
        Session.page_count == 1
    ).count()
    
    bounce_rate = (bounce_sessions / total_sessions * 100) if total_sessions > 0 else 0
    
    # 平均会话时长
    sessions_with_duration = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time.between(start_date, end_date),
        Session.end_time.isnot(None)
    ).all()
    
    if sessions_with_duration:
        total_duration = sum([s.get_duration() for s in sessions_with_duration])
        avg_duration = total_duration / len(sessions_with_duration)
    else:
        avg_duration = 0
    
    # 每日趋势
    daily_data = db.session.query(
        func.date(PageView.timestamp).label('date'),
        func.count(PageView.id).label('views'),
        func.count(func.distinct(PageView.session_id)).label('visitors')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).group_by(
        func.date(PageView.timestamp)
    ).order_by('date').all()
    
    daily_trend = [{
        'date': row.date.strftime('%Y-%m-%d'),
        'views': row.views,
        'visitors': row.visitors
    } for row in daily_data]
    
    # 热门页面
    top_pages = db.session.query(
        PageView.page_url,
        PageView.page_title,
        func.count(PageView.id).label('views')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).group_by(
        PageView.page_url, PageView.page_title
    ).order_by(
        desc('views')
    ).limit(10).all()
    
    top_pages_data = [{
        'url': row.page_url,
        'title': row.page_title or row.page_url,
        'views': row.views
    } for row in top_pages]
    
    return {
        'period': {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        },
        'summary': {
            'total_views': total_views,
            'unique_visitors': unique_visitors,
            'bounce_rate': round(bounce_rate, 1),
            'avg_duration': round(avg_duration, 1)
        },
        'daily_trend': daily_trend,
        'top_pages': top_pages_data
    }

def generate_traffic_report(website_id, start_date, end_date):
    """生成流量报告"""
    # 流量来源
    sources_data = db.session.query(
        func.coalesce(PageView.referrer, '直接访问').label('source'),
        func.count(PageView.id).label('views'),
        func.count(func.distinct(PageView.session_id)).label('visitors')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).group_by(
        'source'
    ).order_by(
        desc('views')
    ).limit(20).all()
    
    # 处理来源数据
    traffic_sources = []
    for row in sources_data:
        source = row.source
        if source and source != '直接访问':
            try:
                from urllib.parse import urlparse
                domain = urlparse(source).netloc
                if domain:
                    source = domain
            except:
                pass
        
        traffic_sources.append({
            'source': source,
            'views': row.views,
            'visitors': row.visitors
        })
    
    # 每小时流量分布
    hourly_data = db.session.query(
        func.extract('hour', PageView.timestamp).label('hour'),
        func.count(PageView.id).label('views')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).group_by(
        func.extract('hour', PageView.timestamp)
    ).order_by('hour').all()
    
    hourly_distribution = [{
        'hour': int(row.hour),
        'views': row.views
    } for row in hourly_data]
    
    return {
        'period': {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        },
        'traffic_sources': traffic_sources,
        'hourly_distribution': hourly_distribution
    }

def generate_pages_report(website_id, start_date, end_date):
    """生成页面报告"""
    # 页面性能数据
    pages_data = db.session.query(
        PageView.page_url,
        PageView.page_title,
        func.count(PageView.id).label('views'),
        func.count(func.distinct(PageView.session_id)).label('unique_views'),
        func.avg(PageView.time_on_page).label('avg_time')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).group_by(
        PageView.page_url, PageView.page_title
    ).order_by(
        desc('views')
    ).limit(50).all()
    
    pages_performance = []
    for row in pages_data:
        # 计算跳出率
        page_sessions = Session.query.join(PageView).filter(
            PageView.website_id == website_id,
            PageView.page_url == row.page_url,
            PageView.timestamp.between(start_date, end_date)
        ).distinct().count()
        
        bounce_sessions = Session.query.join(PageView).filter(
            PageView.website_id == website_id,
            PageView.page_url == row.page_url,
            PageView.timestamp.between(start_date, end_date),
            Session.page_count == 1
        ).distinct().count()
        
        bounce_rate = (bounce_sessions / page_sessions * 100) if page_sessions > 0 else 0
        
        pages_performance.append({
            'url': row.page_url,
            'title': row.page_title or row.page_url,
            'views': row.views,
            'unique_views': row.unique_views,
            'avg_time': round(row.avg_time or 0, 1),
            'bounce_rate': round(bounce_rate, 1)
        })
    
    return {
        'period': {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        },
        'pages_performance': pages_performance
    }

def generate_sources_report(website_id, start_date, end_date):
    """生成来源报告"""
    # 详细来源分析
    sources_detail = db.session.query(
        PageView.referrer,
        func.count(PageView.id).label('views'),
        func.count(func.distinct(PageView.session_id)).label('sessions'),
        func.avg(PageView.time_on_page).label('avg_time')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date),
        PageView.referrer.isnot(None)
    ).group_by(
        PageView.referrer
    ).order_by(
        desc('views')
    ).limit(30).all()
    
    sources_analysis = []
    for row in sources_detail:
        try:
            from urllib.parse import urlparse
            parsed = urlparse(row.referrer)
            domain = parsed.netloc
            path = parsed.path
        except:
            domain = row.referrer
            path = ''
        
        sources_analysis.append({
            'referrer': row.referrer,
            'domain': domain,
            'path': path,
            'views': row.views,
            'sessions': row.sessions,
            'avg_time': round(row.avg_time or 0, 1)
        })
    
    return {
        'period': {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        },
        'sources_analysis': sources_analysis
    }

def generate_behavior_report(website_id, start_date, end_date):
    """生成用户行为报告"""
    # 会话分析
    sessions_data = Session.query.filter(
        Session.website_id == website_id,
        Session.start_time.between(start_date, end_date)
    ).all()
    
    # 会话时长分布
    duration_ranges = {
        '0-30秒': 0,
        '31-60秒': 0,
        '1-3分钟': 0,
        '3-10分钟': 0,
        '10分钟以上': 0
    }
    
    page_count_distribution = {}
    
    for session in sessions_data:
        duration = session.get_duration()
        
        # 时长分布
        if duration <= 30:
            duration_ranges['0-30秒'] += 1
        elif duration <= 60:
            duration_ranges['31-60秒'] += 1
        elif duration <= 180:
            duration_ranges['1-3分钟'] += 1
        elif duration <= 600:
            duration_ranges['3-10分钟'] += 1
        else:
            duration_ranges['10分钟以上'] += 1
        
        # 页面数分布
        page_count = session.page_count
        if page_count in page_count_distribution:
            page_count_distribution[page_count] += 1
        else:
            page_count_distribution[page_count] = 1
    
    # 入口页面分析
    entry_pages = db.session.query(
        PageView.page_url,
        PageView.page_title,
        func.count(func.distinct(PageView.session_id)).label('sessions')
    ).filter(
        PageView.website_id == website_id,
        PageView.timestamp.between(start_date, end_date)
    ).join(
        Session, PageView.session_id == Session.id
    ).filter(
        PageView.timestamp == Session.start_time
    ).group_by(
        PageView.page_url, PageView.page_title
    ).order_by(
        desc('sessions')
    ).limit(10).all()
    
    entry_pages_data = [{
        'url': row.page_url,
        'title': row.page_title or row.page_url,
        'sessions': row.sessions
    } for row in entry_pages]
    
    return {
        'period': {
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d')
        },
        'duration_distribution': duration_ranges,
        'page_count_distribution': dict(sorted(page_count_distribution.items())),
        'entry_pages': entry_pages_data
    }

def export_pdf(report):
    """导出PDF报告"""
    buffer = io.BytesIO()
    try:
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        
        # 样式
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=18,
        spaceAfter=30,
        alignment=1  # 居中
        )
        
        # 内容
        story = []
        
        # 标题
        story.append(Paragraph(f"网站分析报告 - {report.name}", title_style))
        story.append(Spacer(1, 12))
        
        # 报告信息
        report_info = [
        ['报告类型', report.report_type],
        ['生成时间', report.created_at.strftime('%Y-%m-%d %H:%M:%S')],
        ['网站', report.website.name if report.website else 'N/A']
        ]
        
        info_table = Table(report_info)
        info_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 14),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
        ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ]))
        
        story.append(info_table)
        story.append(Spacer(1, 20))
        
        # 报告数据
        data = report.get_data()
        if data:
            if 'summary' in data:
                summary = data['summary']
                summary_data = [
                ['指标', '数值'],
                ['总浏览量', str(summary.get('total_views', 0))],
                ['独立访客', str(summary.get('unique_visitors', 0))],
                ['跳出率', f"{summary.get('bounce_rate', 0)}%"],
                ['平均会话时长', f"{summary.get('avg_duration', 0)}秒"]
                ]
                
                summary_table = Table(summary_data)
                summary_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 12),
                ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
                ]))
                
                story.append(Paragraph("数据概览", styles['Heading2']))
                story.append(summary_table)
                story.append(Spacer(1, 20))
        
        # 构建PDF
        doc.build(story)
        buffer.seek(0)
        
        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"{report.name}_{datetime.now().strftime('%Y%m%d')}.pdf",
            mimetype='application/pdf'
        )
    except Exception as e:
        buffer.close()
        raise e
    finally:
        # 确保缓冲区在发送后被关闭
        # Flask的send_file会处理这个，但添加额外保护
        pass

def export_csv(report):
    """导出CSV报告"""
    output = io.StringIO()
    try:
        writer = csv.writer(output)
        
        # 写入报告基本信息
        writer.writerow(['报告名称', report.name])
        writer.writerow(['报告类型', report.report_type])
        writer.writerow(['生成时间', report.created_at.strftime('%Y-%m-%d %H:%M:%S')])
        writer.writerow(['网站', report.website.name if report.website else 'N/A'])
        writer.writerow([])
        
        # 写入报告数据
        data = report.get_data()
        if data:
            if 'summary' in data:
                writer.writerow(['数据概览'])
                writer.writerow(['指标', '数值'])
                summary = data['summary']
                writer.writerow(['总浏览量', summary.get('total_views', 0)])
                writer.writerow(['独立访客', summary.get('unique_visitors', 0)])
                writer.writerow(['跳出率', f"{summary.get('bounce_rate', 0)}%"])
                writer.writerow(['平均会话时长', f"{summary.get('avg_duration', 0)}秒"])
                writer.writerow([])
            
            if 'top_pages' in data:
                writer.writerow(['热门页面'])
                writer.writerow(['页面URL', '页面标题', '浏览量'])
                for page in data['top_pages']:
                    writer.writerow([page['url'], page['title'], page['views']])
    
        output.seek(0)
        
        from flask import Response
        response = Response(
            output.getvalue(),
            mimetype='text/csv',
            headers={
                'Content-Disposition': f'attachment; filename={report.name}_{datetime.now().strftime("%Y%m%d")}.csv'
            }
        )
        return response
    except Exception as e:
        raise e
    finally:
        output.close()

def export_json(report):
    """导出JSON报告"""
    report_data = {
        'report_info': {
            'name': report.name,
            'type': report.report_type,
            'created_at': report.created_at.isoformat(),
            'website': report.website.name if report.website else None
        },
        'data': report.get_data()
    }
    
    from flask import Response
    return Response(
        json.dumps(report_data, indent=2, ensure_ascii=False),
        mimetype='application/json',
        headers={
            'Content-Disposition': f'attachment; filename={report.name}_{datetime.now().strftime("%Y%m%d")}.json'
        }
    )