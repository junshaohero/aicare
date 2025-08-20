from flask import Blueprint, render_template, request, flash, redirect, url_for, jsonify
from flask_login import login_user, logout_user, login_required, current_user
from app import db
from app.models.user import User
from werkzeug.security import check_password_hash
import re
import secrets
import hashlib
from datetime import datetime, timedelta

# 创建认证蓝图
auth_bp = Blueprint('auth', __name__, url_prefix='/auth')

@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    """用户登录"""
    if current_user.is_authenticated:
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            return jsonify({'success': True, 'redirect': url_for('dashboard.index')})
        return redirect(url_for('dashboard.index'))
    
    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        password = request.form.get('password', '')
        remember = bool(request.form.get('remember'))
        
        # 验证输入
        if not email or not password:
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({'success': False, 'message': '请输入邮箱和密码'})
            flash('请输入邮箱和密码', 'error')
            return render_template('auth/login.html')
        
        # 查找用户
        try:
            user = User.query.filter_by(email=email).first()
        except Exception as e:
            # 数据库连接错误
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({'success': False, 'message': '数据库连接失败，请稍后重试'})
            flash('数据库连接失败，请稍后重试', 'error')
            return render_template('auth/login.html')
        
        if user and user.check_password(password):
            if not user.is_active:
                if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                    return jsonify({'success': False, 'message': '账户已被禁用，请联系管理员'})
                flash('账户已被禁用，请联系管理员', 'error')
                return render_template('auth/login.html')
            
            # 登录用户
            login_user(user, remember=remember)
            
            # 重定向到原来要访问的页面或仪表板
            next_page = request.args.get('next')
            redirect_url = next_page if next_page else url_for('dashboard.index')
            
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({
                    'success': True, 
                    'message': f'欢迎回来，{user.name}！',
                    'redirect': redirect_url
                })
            
            flash(f'欢迎回来，{user.name}！', 'success')
            return redirect(redirect_url)
        else:
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({'success': False, 'message': '邮箱或密码错误'})
            flash('邮箱或密码错误', 'error')
    
    return render_template('auth/login.html')

@auth_bp.route('/register', methods=['GET', 'POST'])
def register():
    """用户注册"""
    if current_user.is_authenticated:
        return redirect(url_for('dashboard.index'))
    
    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        name = request.form.get('name', '').strip()
        password = request.form.get('password', '')
        confirm_password = request.form.get('confirm_password', '')
        
        # 验证输入
        errors = []
        
        if not email:
            errors.append('请输入邮箱地址')
        elif not re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', email):
            errors.append('请输入有效的邮箱地址')
        
        if not name:
            errors.append('请输入姓名')
        elif len(name) < 2:
            errors.append('姓名至少需要2个字符')
        
        if not password:
            errors.append('请输入密码')
        elif len(password) < 8:
            errors.append('密码至少需要8个字符')
        elif not any(c.isupper() for c in password):
            errors.append('密码必须包含至少一个大写字母')
        elif not any(c.islower() for c in password):
            errors.append('密码必须包含至少一个小写字母')
        elif not any(c.isdigit() for c in password):
            errors.append('密码必须包含至少一个数字')
        elif not any(c in '!@#$%^&*()_+-=[]{}|;:,.<>?' for c in password):
            errors.append('密码必须包含至少一个特殊字符')
        
        if password != confirm_password:
            errors.append('两次输入的密码不一致')
        
        # 检查邮箱是否已被使用
        if email and User.query.filter_by(email=email).first():
            errors.append('该邮箱已被注册')
        
        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template('auth/register.html')
        
        # 创建新用户
        try:
            user = User(
                email=email,
                name=name,
                role='user'  # 默认为普通用户
            )
            user.set_password(password)
            
            db.session.add(user)
            db.session.commit()
            
            flash('注册成功！请登录', 'success')
            return redirect(url_for('auth.login'))
            
        except Exception as e:
            db.session.rollback()
            flash('注册失败，请稍后重试', 'error')
            return render_template('auth/register.html')
    
    return render_template('auth/register.html')

@auth_bp.route('/logout')
@login_required
def logout():
    """用户登出"""
    logout_user()
    flash('您已成功登出', 'info')
    return redirect(url_for('main.index'))

@auth_bp.route('/profile', methods=['GET', 'POST'])
@login_required
def profile():
    """用户资料"""
    if request.method == 'POST':
        name = request.form.get('name', '').strip()
        current_password = request.form.get('current_password', '')
        new_password = request.form.get('new_password', '')
        confirm_password = request.form.get('confirm_password', '')
        
        errors = []
        
        # 验证姓名
        if not name:
            errors.append('请输入姓名')
        elif len(name) < 2:
            errors.append('姓名至少需要2个字符')
        
        # 如果要修改密码
        if new_password:
            if not current_password:
                errors.append('请输入当前密码')
            elif not current_user.check_password(current_password):
                errors.append('当前密码错误')
            elif len(new_password) < 6:
                errors.append('新密码至少需要6个字符')
            elif new_password != confirm_password:
                errors.append('两次输入的新密码不一致')
        
        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template('auth/profile.html')
        
        # 更新用户信息
        try:
            current_user.name = name
            if new_password:
                current_user.set_password(new_password)
            
            db.session.commit()
            flash('资料更新成功', 'success')
            
        except ValueError as e:
            db.session.rollback()
            flash(str(e), 'error')
        except Exception as e:
            db.session.rollback()
            import logging
            logging.error(f"Profile update failed for user {current_user.id}: {str(e)}")
            flash('更新失败，请稍后重试', 'error')
    
    return render_template('auth/profile.html')

@auth_bp.route('/forgot-password', methods=['GET', 'POST'])
def forgot_password():
    """忘记密码"""
    if current_user.is_authenticated:
        return redirect(url_for('dashboard.index'))
    
    if request.method == 'POST':
        email = request.form.get('email', '').strip().lower()
        
        if not email:
            flash('请输入邮箱地址', 'error')
            return render_template('auth/forgot_password.html')
        
        user = User.query.filter_by(email=email).first()
        if user:
            # 生成安全的重置token
            token = secrets.token_urlsafe(32)
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            
            # 存储token和过期时间（需要在User模型中添加这些字段）
            user.reset_token = token_hash
            user.reset_token_expiry = datetime.utcnow() + timedelta(hours=1)
            
            try:
                db.session.commit()
                # 实际生产环境应发送邮件，这里仅记录token用于演示
                print(f"Password reset token for {email}: {token}")
                flash('密码重置链接已发送到您的邮箱（有效期1小时）', 'success')
            except Exception as e:
                db.session.rollback()
                flash('发送重置链接失败，请稍后重试', 'error')
        else:
            # 为了安全，即使用户不存在也显示相同消息
            flash('密码重置链接已发送到您的邮箱（有效期1小时）', 'success')
        
        return redirect(url_for('auth.login'))
    
    return render_template('auth/forgot_password.html')

@auth_bp.route('/reset-password/<token>', methods=['GET', 'POST'])
def reset_password(token):
    """重置密码"""
    if current_user.is_authenticated:
        return redirect(url_for('dashboard.index'))
    
    # 验证token的有效性
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    user = User.query.filter_by(reset_token=token_hash).first()
    
    if not user or not user.reset_token_expiry or user.reset_token_expiry < datetime.utcnow():
        flash('密码重置链接无效或已过期', 'error')
        return redirect(url_for('auth.forgot_password'))
    
    if request.method == 'POST':
        password = request.form.get('password', '')
        confirm_password = request.form.get('confirm_password', '')
        
        errors = []
        
        if not password:
            errors.append('请输入新密码')
        elif len(password) < 8:
            errors.append('密码至少需要8个字符')
        elif not any(c.isupper() for c in password):
            errors.append('密码必须包含至少一个大写字母')
        elif not any(c.islower() for c in password):
            errors.append('密码必须包含至少一个小写字母')
        elif not any(c.isdigit() for c in password):
            errors.append('密码必须包含至少一个数字')
        elif not any(c in '!@#$%^&*()_+-=[]{}|;:,.<>?' for c in password):
            errors.append('密码必须包含至少一个特殊字符')
        
        if password != confirm_password:
            errors.append('两次输入的密码不一致')
        
        if errors:
            for error in errors:
                flash(error, 'error')
            return render_template('auth/reset_password.html', token=token)
        
        # 更新用户密码
        try:
            user.set_password(password)
            user.reset_token = None
            user.reset_token_expiry = None
            db.session.commit()
            
            flash('密码重置成功，请使用新密码登录', 'success')
            return redirect(url_for('auth.login'))
        except Exception as e:
            db.session.rollback()
            flash('密码重置失败，请稍后重试', 'error')
            return render_template('auth/reset_password.html', token=token)
    
    return render_template('auth/reset_password.html', token=token)

@auth_bp.route('/check-email', methods=['POST'])
def check_email():
    """检查邮箱是否可用（AJAX）"""
    email = request.json.get('email', '').strip().lower()
    
    if not email:
        return jsonify({'available': False, 'message': '请输入邮箱地址'})
    
    if not re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', email):
        return jsonify({'available': False, 'message': '请输入有效的邮箱地址'})
    
    user = User.query.filter_by(email=email).first()
    if user:
        return jsonify({'available': False, 'message': '该邮箱已被注册'})
    
    return jsonify({'available': True, 'message': '邮箱可用'})