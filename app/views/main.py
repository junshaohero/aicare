from flask import Blueprint, render_template, redirect, url_for
from flask_login import current_user

# 创建主页蓝图
main_bp = Blueprint('main', __name__)

@main_bp.route('/')
def index():
    """首页"""
    if current_user.is_authenticated:
        return redirect(url_for('dashboard.index'))
    return render_template('index.html')

@main_bp.route('/about')
def about():
    """关于页面"""
    return render_template('about.html')

@main_bp.route('/features')
def features():
    """功能介绍页面"""
    return render_template('features.html')

@main_bp.route('/pricing')
def pricing():
    """价格页面"""
    return render_template('pricing.html')

@main_bp.route('/contact')
def contact():
    """联系我们页面"""
    return render_template('contact.html')