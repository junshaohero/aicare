from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager
from flask_wtf.csrf import CSRFProtect
from config import config

# 初始化扩展
db = SQLAlchemy()
login_manager = LoginManager()
csrf = CSRFProtect()

def create_app(config_name='default'):
    """应用工厂函数"""
    import os
    # 获取项目根目录路径
    basedir = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))
    template_dir = os.path.join(basedir, 'templates')
    static_dir = os.path.join(basedir, 'static')
    
    app = Flask(__name__, template_folder=template_dir, static_folder=static_dir)
    app.config.from_object(config[config_name])
    
    # 初始化扩展
    db.init_app(app)
    login_manager.init_app(app)
    csrf.init_app(app)
    
    # 配置登录管理器
    login_manager.login_view = 'auth.login'
    login_manager.login_message = '请先登录以访问此页面。'
    login_manager.login_message_category = 'info'
    
    # 注册蓝图
    from app.views.auth import auth_bp
    from app.views.main import main_bp
    from app.views.dashboard import dashboard_bp
    from app.views.websites import websites_bp
    from app.views.analytics import analytics_bp
    from app.views.reports import reports_bp
    from app.views.api import api_bp
    
    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(main_bp)
    app.register_blueprint(dashboard_bp, url_prefix='/dashboard')
    app.register_blueprint(websites_bp, url_prefix='/websites')
    app.register_blueprint(analytics_bp, url_prefix='/analytics')
    app.register_blueprint(reports_bp, url_prefix='/reports')
    app.register_blueprint(api_bp, url_prefix='/api')
    
    # CSRF豁免跟踪API（不需要CSRF保护）
    csrf.exempt(api_bp)
    
    # 创建数据库表
    with app.app_context():
        db.create_all()
    
    # 添加CSRF token到模板上下文
    @app.context_processor
    def inject_csrf_token():
        from flask_wtf.csrf import generate_csrf
        return dict(csrf_token=generate_csrf)
    
    # 注册模板过滤器
    @app.template_filter('format_duration')
    def format_duration(seconds):
        """格式化时长"""
        if not seconds:
            return '0秒'
        if seconds < 60:
            return f'{int(seconds)}秒'
        elif seconds < 3600:
            return f'{int(seconds / 60)}分钟'
        else:
            hours = int(seconds / 3600)
            minutes = int((seconds % 3600) / 60)
            return f'{hours}小时{minutes}分钟' if minutes else f'{hours}小时'
    
    return app

# 用户加载回调
@login_manager.user_loader
def load_user(user_id):
    from app.models.user import User
    return User.query.get(int(user_id))