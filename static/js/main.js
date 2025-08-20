// 主要JavaScript文件 - 通用功能和工具函数

// 全局配置
const CONFIG = {
    API_BASE_URL: '/api',
    CHART_COLORS: {
        primary: '#667eea',
        secondary: '#764ba2',
        success: '#28a745',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8',
        light: '#f8f9fa',
        dark: '#343a40'
    },
    ANIMATION_DURATION: 300,
    DEBOUNCE_DELAY: 500,
    REFRESH_INTERVAL: 30000 // 30秒
};

// 工具函数类
class Utils {
    // 格式化数字
    static formatNumber(num) {
        if (num === null || num === undefined) return '0';
        
        const absNum = Math.abs(num);
        
        if (absNum >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (absNum >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        } else {
            return num.toLocaleString();
        }
    }
    
    // 格式化百分比
    static formatPercentage(num, decimals = 1) {
        if (num === null || num === undefined) return '0%';
        return num.toFixed(decimals) + '%';
    }
    
    // 格式化时间
    static formatDuration(seconds) {
        if (!seconds || seconds < 0) return '0s';
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours}h ${minutes}m ${secs}s`;
        } else if (minutes > 0) {
            return `${minutes}m ${secs}s`;
        } else {
            return `${secs}s`;
        }
    }
    
    // 格式化日期
    static formatDate(date, format = 'YYYY-MM-DD') {
        if (!date) return '';
        
        const d = new Date(date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        
        switch (format) {
            case 'YYYY-MM-DD':
                return `${year}-${month}-${day}`;
            case 'YYYY-MM-DD HH:mm':
                return `${year}-${month}-${day} ${hours}:${minutes}`;
            case 'YYYY-MM-DD HH:mm:ss':
                return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
            case 'MM/DD/YYYY':
                return `${month}/${day}/${year}`;
            case 'relative':
                return Utils.getRelativeTime(d);
            default:
                return d.toLocaleDateString();
        }
    }
    
    // 获取相对时间
    static getRelativeTime(date) {
        const now = new Date();
        const diff = now - new Date(date);
        const seconds = Math.floor(diff / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) {
            return `${days}天前`;
        } else if (hours > 0) {
            return `${hours}小时前`;
        } else if (minutes > 0) {
            return `${minutes}分钟前`;
        } else {
            return '刚刚';
        }
    }
    
    // 防抖函数
    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
    
    // 节流函数
    static throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
    
    // 深拷贝
    static deepClone(obj) {
        if (obj === null || typeof obj !== 'object') return obj;
        if (obj instanceof Date) return new Date(obj.getTime());
        if (obj instanceof Array) return obj.map(item => Utils.deepClone(item));
        if (typeof obj === 'object') {
            const clonedObj = {};
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    clonedObj[key] = Utils.deepClone(obj[key]);
                }
            }
            return clonedObj;
        }
    }
    
    // 生成随机ID
    static generateId(length = 8) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }
    
    // 验证邮箱
    static validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }
    
    // 验证URL
    static validateUrl(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    }
    
    // 获取查询参数
    static getQueryParam(name) {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get(name);
    }
    
    // 设置查询参数
    static setQueryParam(name, value) {
        const url = new URL(window.location);
        url.searchParams.set(name, value);
        window.history.pushState({}, '', url);
    }
    
    // 移除查询参数
    static removeQueryParam(name) {
        const url = new URL(window.location);
        url.searchParams.delete(name);
        window.history.pushState({}, '', url);
    }
    
    // 复制到剪贴板
    static async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (err) {
            // 降级方案
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                return true;
            } catch (err) {
                return false;
            } finally {
                document.body.removeChild(textArea);
            }
        }
    }
    
    // 下载文件
    static downloadFile(data, filename, type = 'text/plain') {
        const blob = new Blob([data], { type });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }
    
    // 获取设备类型
    static getDeviceType() {
        const userAgent = navigator.userAgent;
        if (/tablet|ipad|playbook|silk/i.test(userAgent)) {
            return 'tablet';
        }
        if (/mobile|iphone|ipod|android|blackberry|opera|mini|windows\sce|palm|smartphone|iemobile/i.test(userAgent)) {
            return 'mobile';
        }
        return 'desktop';
    }
    
    // 获取浏览器信息
    static getBrowserInfo() {
        const userAgent = navigator.userAgent;
        let browser = 'Unknown';
        
        if (userAgent.indexOf('Chrome') > -1) {
            browser = 'Chrome';
        } else if (userAgent.indexOf('Firefox') > -1) {
            browser = 'Firefox';
        } else if (userAgent.indexOf('Safari') > -1) {
            browser = 'Safari';
        } else if (userAgent.indexOf('Edge') > -1) {
            browser = 'Edge';
        } else if (userAgent.indexOf('Opera') > -1) {
            browser = 'Opera';
        }
        
        return browser;
    }
}

// API请求类
class API {
    static async request(endpoint, options = {}) {
        const url = `${CONFIG.API_BASE_URL}${endpoint}`;
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        };
        
        const config = { ...defaultOptions, ...options };
        
        try {
            const response = await fetch(url, config);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                return await response.json();
            } else {
                return await response.text();
            }
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }
    
    static async get(endpoint, params = {}) {
        const url = new URL(`${CONFIG.API_BASE_URL}${endpoint}`, window.location.origin);
        Object.keys(params).forEach(key => {
            if (params[key] !== null && params[key] !== undefined) {
                url.searchParams.append(key, params[key]);
            }
        });
        
        return this.request(url.pathname + url.search);
    }
    
    static async post(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }
    
    static async put(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }
    
    static async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }
}

// 通知系统
class NotificationSystem {
    static show(message, type = 'info', duration = 5000) {
        // 如果存在 toast 库，使用它
        if (typeof toast !== 'undefined') {
            switch (type) {
                case 'success':
                    toast.success(message);
                    break;
                case 'error':
                    toast.error(message);
                    break;
                case 'warning':
                    toast.warning(message);
                    break;
                default:
                    toast.info(message);
            }
            return;
        }
        
        // 降级方案：创建自定义通知
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} notification-toast`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            min-width: 300px;
            max-width: 500px;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            animation: slideInRight 0.3s ease-out;
        `;
        
        notification.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: space-between;">
                <span>${message}</span>
                <button type="button" class="btn-close" style="margin-left: 1rem;"></button>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // 关闭按钮事件
        const closeBtn = notification.querySelector('.btn-close');
        closeBtn.addEventListener('click', () => {
            this.remove(notification);
        });
        
        // 自动关闭
        if (duration > 0) {
            setTimeout(() => {
                this.remove(notification);
            }, duration);
        }
    }
    
    static remove(notification) {
        notification.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }
    
    static success(message, duration = 5000) {
        this.show(message, 'success', duration);
    }
    
    static error(message, duration = 5000) {
        this.show(message, 'danger', duration);
    }
    
    static warning(message, duration = 5000) {
        this.show(message, 'warning', duration);
    }
    
    static info(message, duration = 5000) {
        this.show(message, 'info', duration);
    }
}

// 加载状态管理
class LoadingManager {
    static show(element, text = '加载中...') {
        if (typeof element === 'string') {
            element = document.querySelector(element);
        }
        
        if (!element) return;
        
        const overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.innerHTML = `
            <div class="loading-content">
                <div class="loading-spinner"></div>
                <div class="loading-text">${text}</div>
            </div>
        `;
        
        element.style.position = 'relative';
        element.appendChild(overlay);
    }
    
    static hide(element) {
        if (typeof element === 'string') {
            element = document.querySelector(element);
        }
        
        if (!element) return;
        
        const overlay = element.querySelector('.loading-overlay');
        if (overlay) {
            overlay.remove();
        }
    }
    
    static showGlobal(text = '加载中...') {
        this.show(document.body, text);
    }
    
    static hideGlobal() {
        this.hide(document.body);
    }
}

// 模态框管理
class ModalManager {
    static show(modalId) {
        const modal = document.getElementById(modalId);
        if (modal && typeof bootstrap !== 'undefined') {
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();
            return bsModal;
        }
    }
    
    static hide(modalId) {
        const modal = document.getElementById(modalId);
        if (modal && typeof bootstrap !== 'undefined') {
            const bsModal = bootstrap.Modal.getInstance(modal);
            if (bsModal) {
                bsModal.hide();
            }
        }
    }
    
    static confirm(title, message, onConfirm, onCancel) {
        const modalId = 'confirmModal';
        let modal = document.getElementById(modalId);
        
        if (!modal) {
            modal = document.createElement('div');
            modal.className = 'modal fade';
            modal.id = modalId;
            modal.innerHTML = `
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title"></h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body"></div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">取消</button>
                            <button type="button" class="btn btn-primary confirm-btn">确认</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        modal.querySelector('.modal-title').textContent = title;
        modal.querySelector('.modal-body').textContent = message;
        
        const confirmBtn = modal.querySelector('.confirm-btn');
        const cancelBtn = modal.querySelector('[data-bs-dismiss="modal"]');
        
        // 移除之前的事件监听器
        confirmBtn.replaceWith(confirmBtn.cloneNode(true));
        const newConfirmBtn = modal.querySelector('.confirm-btn');
        
        newConfirmBtn.addEventListener('click', () => {
            if (onConfirm) onConfirm();
            this.hide(modalId);
        });
        
        if (onCancel) {
            cancelBtn.addEventListener('click', onCancel);
        }
        
        this.show(modalId);
    }
}

// 表单验证
class FormValidator {
    constructor(form) {
        this.form = typeof form === 'string' ? document.querySelector(form) : form;
        this.rules = {};
        this.messages = {};
    }
    
    addRule(field, rule, message) {
        if (!this.rules[field]) {
            this.rules[field] = [];
        }
        this.rules[field].push(rule);
        
        if (!this.messages[field]) {
            this.messages[field] = [];
        }
        this.messages[field].push(message);
    }
    
    validate() {
        let isValid = true;
        const errors = {};
        
        for (const field in this.rules) {
            const input = this.form.querySelector(`[name="${field}"]`);
            if (!input) continue;
            
            const value = input.value.trim();
            const fieldRules = this.rules[field];
            const fieldMessages = this.messages[field];
            
            for (let i = 0; i < fieldRules.length; i++) {
                const rule = fieldRules[i];
                const message = fieldMessages[i];
                
                if (!rule(value)) {
                    errors[field] = message;
                    isValid = false;
                    break;
                }
            }
        }
        
        this.displayErrors(errors);
        return { isValid, errors };
    }
    
    displayErrors(errors) {
        // 清除之前的错误
        this.form.querySelectorAll('.is-invalid').forEach(input => {
            input.classList.remove('is-invalid');
        });
        this.form.querySelectorAll('.invalid-feedback').forEach(feedback => {
            feedback.remove();
        });
        
        // 显示新错误
        for (const field in errors) {
            const input = this.form.querySelector(`[name="${field}"]`);
            if (input) {
                input.classList.add('is-invalid');
                
                const feedback = document.createElement('div');
                feedback.className = 'invalid-feedback';
                feedback.textContent = errors[field];
                input.parentNode.appendChild(feedback);
            }
        }
    }
    
    // 常用验证规则
    static rules = {
        required: (value) => value.length > 0,
        email: (value) => Utils.validateEmail(value),
        url: (value) => Utils.validateUrl(value),
        minLength: (min) => (value) => value.length >= min,
        maxLength: (max) => (value) => value.length <= max,
        pattern: (regex) => (value) => regex.test(value),
        numeric: (value) => /^\d+$/.test(value),
        alphanumeric: (value) => /^[a-zA-Z0-9]+$/.test(value)
    };
}

// 数据缓存
class DataCache {
    constructor(ttl = 300000) { // 默认5分钟过期
        this.cache = new Map();
        this.ttl = ttl;
    }
    
    set(key, data) {
        const expiry = Date.now() + this.ttl;
        this.cache.set(key, { data, expiry });
    }
    
    get(key) {
        const item = this.cache.get(key);
        if (!item) return null;
        
        if (Date.now() > item.expiry) {
            this.cache.delete(key);
            return null;
        }
        
        return item.data;
    }
    
    has(key) {
        return this.get(key) !== null;
    }
    
    delete(key) {
        this.cache.delete(key);
    }
    
    clear() {
        this.cache.clear();
    }
    
    size() {
        return this.cache.size;
    }
}

// 全局实例
const cache = new DataCache();

// 页面初始化
document.addEventListener('DOMContentLoaded', function() {
    // 初始化工具提示
    if (typeof bootstrap !== 'undefined') {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }
    
    // 初始化弹出框
    if (typeof bootstrap !== 'undefined') {
        const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'));
        popoverTriggerList.map(function (popoverTriggerEl) {
            return new bootstrap.Popover(popoverTriggerEl);
        });
    }
    
    // 添加复制按钮功能
    document.querySelectorAll('[data-copy]').forEach(button => {
        button.addEventListener('click', async function() {
            const text = this.getAttribute('data-copy');
            const success = await Utils.copyToClipboard(text);
            
            if (success) {
                NotificationSystem.success('已复制到剪贴板');
                
                // 临时改变按钮文本
                const originalText = this.textContent;
                this.textContent = '已复制';
                setTimeout(() => {
                    this.textContent = originalText;
                }, 2000);
            } else {
                NotificationSystem.error('复制失败');
            }
        });
    });
    
    // 添加确认删除功能
    document.querySelectorAll('[data-confirm-delete]').forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();
            
            const message = this.getAttribute('data-confirm-delete') || '确定要删除吗？';
            const url = this.href || this.getAttribute('data-url');
            
            ModalManager.confirm('确认删除', message, () => {
                if (url) {
                    window.location.href = url;
                } else {
                    // 如果是表单提交
                    const form = this.closest('form');
                    if (form) {
                        form.submit();
                    }
                }
            });
        });
    });
    
    // 添加自动刷新功能
    const autoRefreshElements = document.querySelectorAll('[data-auto-refresh]');
    window.autoRefreshTimers = window.autoRefreshTimers || [];
    
    autoRefreshElements.forEach(element => {
        const interval = parseInt(element.getAttribute('data-auto-refresh')) || CONFIG.REFRESH_INTERVAL;
        const url = element.getAttribute('data-refresh-url') || window.location.href;
        
        const timerId = setInterval(async () => {
            // 检查元素是否仍在DOM中
            if (!document.body.contains(element)) {
                clearInterval(timerId);
                const index = window.autoRefreshTimers.indexOf(timerId);
                if (index > -1) {
                    window.autoRefreshTimers.splice(index, 1);
                }
                return;
            }
            
            try {
                const response = await fetch(url);
                const html = await response.text();
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const newElement = doc.querySelector(`[data-auto-refresh="${interval}"]`);
                
                if (newElement) {
                    element.innerHTML = newElement.innerHTML;
                }
            } catch (error) {
                console.error('Auto refresh failed:', error);
            }
        }, interval);
        
        window.autoRefreshTimers.push(timerId);
    });
    
    // 页面卸载时清理定时器
    window.addEventListener('beforeunload', () => {
        if (window.autoRefreshTimers) {
            window.autoRefreshTimers.forEach(timerId => clearInterval(timerId));
            window.autoRefreshTimers = [];
        }
    });
    
    // 添加表单自动保存功能
    document.querySelectorAll('[data-auto-save]').forEach(form => {
        const inputs = form.querySelectorAll('input, textarea, select');
        const saveKey = form.getAttribute('data-auto-save');
        
        // 加载保存的数据
        const savedData = localStorage.getItem(saveKey);
        if (savedData) {
            try {
                const data = JSON.parse(savedData);
                for (const name in data) {
                    const input = form.querySelector(`[name="${name}"]`);
                    if (input) {
                        input.value = data[name];
                    }
                }
            } catch (error) {
                console.error('Failed to load saved form data:', error);
            }
        }
        
        // 自动保存
        const saveData = Utils.debounce(() => {
            const data = {};
            inputs.forEach(input => {
                if (input.name) {
                    data[input.name] = input.value;
                }
            });
            localStorage.setItem(saveKey, JSON.stringify(data));
        }, 1000);
        
        inputs.forEach(input => {
            input.addEventListener('input', saveData);
        });
        
        // 表单提交时清除保存的数据
        form.addEventListener('submit', () => {
            localStorage.removeItem(saveKey);
        });
    });
});

// 导出到全局
window.Utils = Utils;
window.API = API;
window.NotificationSystem = NotificationSystem;
window.LoadingManager = LoadingManager;
window.ModalManager = ModalManager;
window.FormValidator = FormValidator;
window.DataCache = DataCache;
window.cache = cache;
window.CONFIG = CONFIG;

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
    
    .notification-toast {
        animation: slideInRight 0.3s ease-out;
    }
`;
document.head.appendChild(style);