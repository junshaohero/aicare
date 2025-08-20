/**
 * 通用工具函数库
 * 提供常用的工具函数和辅助方法
 */

// 全局配置
const UTILS_CONFIG = {
    // API配置
    api: {
        baseUrl: '/api',
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 1000
    },
    
    // 日期格式
    dateFormats: {
        short: 'YYYY-MM-DD',
        long: 'YYYY-MM-DD HH:mm:ss',
        display: 'MMM DD, YYYY',
        time: 'HH:mm:ss'
    },
    
    // 数字格式
    numberFormats: {
        decimal: 2,
        thousand: ',',
        currency: '$'
    },
    
    // 消息显示时间
    messageTimeout: {
        success: 3000,
        error: 5000,
        warning: 4000,
        info: 3000
    }
};

/**
 * HTTP请求工具类
 */
class HttpClient {
    constructor(config = {}) {
        this.config = {
            ...UTILS_CONFIG.api,
            ...config
        };
    }
    
    /**
     * 发送GET请求
     * @param {string} url - 请求URL
     * @param {Object} params - 查询参数
     * @param {Object} options - 请求选项
     * @returns {Promise} 请求结果
     */
    async get(url, params = {}, options = {}) {
        const queryString = this.buildQueryString(params);
        const fullUrl = queryString ? `${url}?${queryString}` : url;
        return this.request(fullUrl, {
            method: 'GET',
            ...options
        });
    }
    
    /**
     * 发送POST请求
     * @param {string} url - 请求URL
     * @param {Object} data - 请求数据
     * @param {Object} options - 请求选项
     * @returns {Promise} 请求结果
     */
    async post(url, data = {}, options = {}) {
        return this.request(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            body: JSON.stringify(data),
            ...options
        });
    }
    
    /**
     * 发送PUT请求
     * @param {string} url - 请求URL
     * @param {Object} data - 请求数据
     * @param {Object} options - 请求选项
     * @returns {Promise} 请求结果
     */
    async put(url, data = {}, options = {}) {
        return this.request(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            body: JSON.stringify(data),
            ...options
        });
    }
    
    /**
     * 发送DELETE请求
     * @param {string} url - 请求URL
     * @param {Object} options - 请求选项
     * @returns {Promise} 请求结果
     */
    async delete(url, options = {}) {
        return this.request(url, {
            method: 'DELETE',
            ...options
        });
    }
    
    /**
     * 发送请求
     * @param {string} url - 请求URL
     * @param {Object} options - 请求选项
     * @returns {Promise} 请求结果
     */
    async request(url, options = {}) {
        const fullUrl = url.startsWith('http') ? url : `${this.config.baseUrl}${url}`;
        
        const requestOptions = {
            ...options,
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                ...options.headers
            }
        };
        
        // 添加CSRF令牌
        const csrfToken = this.getCSRFToken();
        if (csrfToken && ['POST', 'PUT', 'DELETE'].includes(options.method)) {
            requestOptions.headers['X-CSRFToken'] = csrfToken;
        }
        
        let attempt = 0;
        while (attempt < this.config.retryAttempts) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
                
                requestOptions.signal = controller.signal;
                
                const response = await fetch(fullUrl, requestOptions);
                clearTimeout(timeoutId);
                
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
                
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    return await response.json();
                } else {
                    return await response.text();
                }
            } catch (error) {
                attempt++;
                if (attempt >= this.config.retryAttempts) {
                    throw error;
                }
                await this.delay(this.config.retryDelay * attempt);
            }
        }
    }
    
    /**
     * 构建查询字符串
     * @param {Object} params - 参数对象
     * @returns {string} 查询字符串
     */
    buildQueryString(params) {
        const searchParams = new URLSearchParams();
        Object.keys(params).forEach(key => {
            const value = params[key];
            if (value !== null && value !== undefined && value !== '') {
                if (Array.isArray(value)) {
                    value.forEach(item => searchParams.append(key, item));
                } else {
                    searchParams.append(key, value);
                }
            }
        });
        return searchParams.toString();
    }
    
    /**
     * 获取CSRF令牌
     * @returns {string|null} CSRF令牌
     */
    getCSRFToken() {
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') : null;
    }
    
    /**
     * 延迟函数
     * @param {number} ms - 延迟毫秒数
     * @returns {Promise} Promise对象
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

/**
 * 日期时间工具类
 */
class DateUtils {
    /**
     * 格式化日期
     * @param {Date|string|number} date - 日期对象、字符串或时间戳
     * @param {string} format - 格式字符串
     * @returns {string} 格式化后的日期字符串
     */
    static format(date, format = UTILS_CONFIG.dateFormats.short) {
        const d = new Date(date);
        if (isNaN(d.getTime())) {
            return 'Invalid Date';
        }
        
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        
        const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ];
        
        return format
            .replace('YYYY', year)
            .replace('MM', month)
            .replace('DD', day)
            .replace('HH', hours)
            .replace('mm', minutes)
            .replace('ss', seconds)
            .replace('MMM', monthNames[d.getMonth()]);
    }
    
    /**
     * 获取相对时间描述
     * @param {Date|string|number} date - 日期
     * @returns {string} 相对时间描述
     */
    static getRelativeTime(date) {
        const now = new Date();
        const target = new Date(date);
        const diffMs = now - target;
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffSecs < 60) {
            return 'just now';
        } else if (diffMins < 60) {
            return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
        } else if (diffHours < 24) {
            return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        } else if (diffDays < 7) {
            return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        } else {
            return this.format(date, UTILS_CONFIG.dateFormats.display);
        }
    }
    
    /**
     * 获取日期范围
     * @param {string} range - 范围类型 (today, yesterday, last7days, last30days, thisMonth, lastMonth)
     * @returns {Object} 包含start和end的日期范围对象
     */
    static getDateRange(range) {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        switch (range) {
            case 'today':
                return {
                    start: new Date(today),
                    end: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1)
                };
            
            case 'yesterday':
                const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
                return {
                    start: new Date(yesterday),
                    end: new Date(yesterday.getTime() + 24 * 60 * 60 * 1000 - 1)
                };
            
            case 'last7days':
                return {
                    start: new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000),
                    end: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1)
                };
            
            case 'last30days':
                return {
                    start: new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000),
                    end: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1)
                };
            
            case 'thisMonth':
                return {
                    start: new Date(now.getFullYear(), now.getMonth(), 1),
                    end: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
                };
            
            case 'lastMonth':
                return {
                    start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
                    end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)
                };
            
            default:
                return {
                    start: new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000),
                    end: new Date(today.getTime() + 24 * 60 * 60 * 1000 - 1)
                };
        }
    }
}

/**
 * 数字格式化工具类
 */
class NumberUtils {
    /**
     * 格式化数字
     * @param {number} num - 数字
     * @param {Object} options - 格式选项
     * @returns {string} 格式化后的数字字符串
     */
    static format(num, options = {}) {
        const config = {
            ...UTILS_CONFIG.numberFormats,
            ...options
        };
        
        if (isNaN(num)) {
            return '0';
        }
        
        const parts = num.toFixed(config.decimal).split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, config.thousand);
        
        if (config.decimal === 0) {
            return parts[0];
        }
        
        return parts.join('.');
    }
    
    /**
     * 格式化百分比
     * @param {number} num - 数字
     * @param {number} decimal - 小数位数
     * @returns {string} 百分比字符串
     */
    static formatPercentage(num, decimal = 1) {
        if (isNaN(num)) {
            return '0%';
        }
        return `${num.toFixed(decimal)}%`;
    }
    
    /**
     * 格式化文件大小
     * @param {number} bytes - 字节数
     * @param {number} decimal - 小数位数
     * @returns {string} 格式化后的文件大小
     */
    static formatBytes(bytes, decimal = 2) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(decimal)) + ' ' + sizes[i];
    }
    
    /**
     * 格式化持续时间
     * @param {number} seconds - 秒数
     * @returns {string} 格式化后的持续时间
     */
    static formatDuration(seconds) {
        if (isNaN(seconds) || seconds < 0) {
            return '0s';
        }
        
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
    
    /**
     * 简化大数字显示
     * @param {number} num - 数字
     * @returns {string} 简化后的数字字符串
     */
    static abbreviate(num) {
        if (isNaN(num)) {
            return '0';
        }
        
        const absNum = Math.abs(num);
        const sign = num < 0 ? '-' : '';
        
        if (absNum >= 1000000000) {
            return sign + (absNum / 1000000000).toFixed(1) + 'B';
        } else if (absNum >= 1000000) {
            return sign + (absNum / 1000000).toFixed(1) + 'M';
        } else if (absNum >= 1000) {
            return sign + (absNum / 1000).toFixed(1) + 'K';
        } else {
            return sign + absNum.toString();
        }
    }
}

/**
 * DOM操作工具类
 */
class DOMUtils {
    /**
     * 安全地获取元素
     * @param {string} selector - CSS选择器
     * @param {Element} context - 上下文元素
     * @returns {Element|null} 元素或null
     */
    static $(selector, context = document) {
        return context.querySelector(selector);
    }
    
    /**
     * 安全地获取多个元素
     * @param {string} selector - CSS选择器
     * @param {Element} context - 上下文元素
     * @returns {NodeList} 元素列表
     */
    static $$(selector, context = document) {
        return context.querySelectorAll(selector);
    }
    
    /**
     * 创建元素
     * @param {string} tag - 标签名
     * @param {Object} attributes - 属性对象
     * @param {string} content - 内容
     * @returns {Element} 创建的元素
     */
    static createElement(tag, attributes = {}, content = '') {
        const element = document.createElement(tag);
        
        Object.keys(attributes).forEach(key => {
            if (key === 'className') {
                element.className = attributes[key];
            } else if (key === 'dataset') {
                Object.keys(attributes[key]).forEach(dataKey => {
                    element.dataset[dataKey] = attributes[key][dataKey];
                });
            } else {
                element.setAttribute(key, attributes[key]);
            }
        });
        
        if (content) {
            element.innerHTML = content;
        }
        
        return element;
    }
    
    /**
     * 显示/隐藏元素
     * @param {Element} element - 元素
     * @param {boolean} show - 是否显示
     */
    static toggle(element, show) {
        if (!element) return;
        
        if (show === undefined) {
            element.style.display = element.style.display === 'none' ? '' : 'none';
        } else {
            element.style.display = show ? '' : 'none';
        }
    }
    
    /**
     * 添加/移除CSS类
     * @param {Element} element - 元素
     * @param {string} className - 类名
     * @param {boolean} add - 是否添加
     */
    static toggleClass(element, className, add) {
        if (!element) return;
        
        if (add === undefined) {
            element.classList.toggle(className);
        } else {
            element.classList.toggle(className, add);
        }
    }
    
    /**
     * 转义HTML
     * @param {string} text - 文本
     * @returns {string} 转义后的文本
     */
    static escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    /**
     * 平滑滚动到元素
     * @param {Element} element - 目标元素
     * @param {Object} options - 滚动选项
     */
    static scrollToElement(element, options = {}) {
        if (!element) return;
        
        element.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
            inline: 'nearest',
            ...options
        });
    }
}

/**
 * 消息提示工具类
 */
class MessageUtils {
    /**
     * 显示消息
     * @param {string} message - 消息内容
     * @param {string} type - 消息类型 (success, error, warning, info)
     * @param {number} duration - 显示时长
     */
    static show(message, type = 'info', duration = null) {
        const timeout = duration || UTILS_CONFIG.messageTimeout[type] || 3000;
        
        // 移除现有消息
        this.clear();
        
        // 创建消息容器
        const container = DOMUtils.createElement('div', {
            className: `alert alert-${type} alert-dismissible fade show message-toast`,
            style: 'position: fixed; top: 20px; right: 20px; z-index: 9999; min-width: 300px; max-width: 500px;'
        });
        
        // 创建消息内容
        const content = DOMUtils.createElement('div', {
            className: 'd-flex align-items-center'
        });
        
        const icon = this.getIcon(type);
        const text = DOMUtils.createElement('span', {}, DOMUtils.escapeHtml(message));
        const closeBtn = DOMUtils.createElement('button', {
            type: 'button',
            className: 'btn-close ms-auto',
            'aria-label': 'Close'
        });
        
        content.appendChild(icon);
        content.appendChild(text);
        content.appendChild(closeBtn);
        container.appendChild(content);
        
        // 添加到页面
        document.body.appendChild(container);
        
        // 绑定关闭事件
        closeBtn.addEventListener('click', () => this.clear());
        
        // 自动关闭
        setTimeout(() => this.clear(), timeout);
    }
    
    /**
     * 显示成功消息
     * @param {string} message - 消息内容
     * @param {number} duration - 显示时长
     */
    static success(message, duration = null) {
        this.show(message, 'success', duration);
    }
    
    /**
     * 显示错误消息
     * @param {string} message - 消息内容
     * @param {number} duration - 显示时长
     */
    static error(message, duration = null) {
        this.show(message, 'danger', duration);
    }
    
    /**
     * 显示警告消息
     * @param {string} message - 消息内容
     * @param {number} duration - 显示时长
     */
    static warning(message, duration = null) {
        this.show(message, 'warning', duration);
    }
    
    /**
     * 显示信息消息
     * @param {string} message - 消息内容
     * @param {number} duration - 显示时长
     */
    static info(message, duration = null) {
        this.show(message, 'info', duration);
    }
    
    /**
     * 清除所有消息
     */
    static clear() {
        const messages = document.querySelectorAll('.message-toast');
        messages.forEach(msg => msg.remove());
    }
    
    /**
     * 获取消息图标
     * @param {string} type - 消息类型
     * @returns {Element} 图标元素
     */
    static getIcon(type) {
        const iconMap = {
            success: 'fas fa-check-circle',
            danger: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };
        
        return DOMUtils.createElement('i', {
            className: `${iconMap[type] || iconMap.info} me-2`
        });
    }
}

/**
 * 本地存储工具类
 */
class StorageUtils {
    /**
     * 设置本地存储
     * @param {string} key - 键
     * @param {any} value - 值
     * @param {number} expiry - 过期时间（毫秒）
     */
    static set(key, value, expiry = null) {
        const item = {
            value: value,
            timestamp: Date.now(),
            expiry: expiry ? Date.now() + expiry : null
        };
        
        try {
            const itemStr = JSON.stringify(item);
            localStorage.setItem(key, itemStr);
            return true;
        } catch (error) {
            // 处理quota exceeded错误
            if (error.name === 'QuotaExceededError' || 
                error.code === 22 || 
                error.code === 1014) {
                console.warn('localStorage quota exceeded, attempting cleanup...');
                
                // 尝试清理过期项
                this.cleanup();
                
                // 再次尝试保存
                try {
                    localStorage.setItem(key, JSON.stringify(item));
                    return true;
                } catch (retryError) {
                    console.error('Failed to save to localStorage after cleanup:', retryError);
                    return false;
                }
            }
            
            console.warn('Failed to save to localStorage:', error);
            return false;
        }
    }
    
    /**
     * 清理过期的localStorage项
     */
    static cleanup() {
        const keysToRemove = [];
        
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            try {
                const item = JSON.parse(localStorage.getItem(key));
                if (item && item.expiry && Date.now() > item.expiry) {
                    keysToRemove.push(key);
                }
            } catch (e) {
                // 忽略解析错误
            }
        }
        
        keysToRemove.forEach(key => {
            try {
                localStorage.removeItem(key);
            } catch (e) {
                // 忽略删除错误
            }
        });
    }
    
    /**
     * 获取本地存储
     * @param {string} key - 键
     * @param {any} defaultValue - 默认值
     * @returns {any} 存储的值或默认值
     */
    static get(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            if (!item) {
                return defaultValue;
            }
            
            const parsed = JSON.parse(item);
            
            // 检查是否过期
            if (parsed.expiry && Date.now() > parsed.expiry) {
                this.remove(key);
                return defaultValue;
            }
            
            return parsed.value;
        } catch (error) {
            console.warn('Failed to read from localStorage:', error);
            return defaultValue;
        }
    }
    
    /**
     * 移除本地存储
     * @param {string} key - 键
     */
    static remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.warn('Failed to remove from localStorage:', error);
        }
    }
    
    /**
     * 清空本地存储
     */
    static clear() {
        try {
            localStorage.clear();
        } catch (error) {
            console.warn('Failed to clear localStorage:', error);
        }
    }
}

/**
 * 验证工具类
 */
class ValidationUtils {
    /**
     * 验证邮箱
     * @param {string} email - 邮箱地址
     * @returns {boolean} 是否有效
     */
    static isValidEmail(email) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email);
    }
    
    /**
     * 验证URL
     * @param {string} url - URL地址
     * @returns {boolean} 是否有效
     */
    static isValidUrl(url) {
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    }
    
    /**
     * 验证密码强度
     * @param {string} password - 密码
     * @returns {Object} 验证结果
     */
    static validatePassword(password) {
        const result = {
            score: 0,
            strength: 'weak',
            requirements: {
                length: password.length >= 8,
                lowercase: /[a-z]/.test(password),
                uppercase: /[A-Z]/.test(password),
                number: /\d/.test(password),
                special: /[!@#$%^&*(),.?":{}|<>]/.test(password)
            }
        };
        
        // 计算分数
        Object.values(result.requirements).forEach(met => {
            if (met) result.score++;
        });
        
        // 确定强度
        if (result.score >= 5) {
            result.strength = 'strong';
        } else if (result.score >= 4) {
            result.strength = 'good';
        } else if (result.score >= 3) {
            result.strength = 'fair';
        } else {
            result.strength = 'weak';
        }
        
        return result;
    }
}

// 创建全局实例
const http = new HttpClient();

// CSRF Token获取方法
function getCSRFToken() {
    // 从 cookie中获取CSRF token
    const name = 'csrf_token';
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) {
        return parts.pop().split(';').shift();
    }
    // 从meta标签获取
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta) {
        return meta.getAttribute('content');
    }
    return '';
}

// HTML转义方法（兼容旧版本）
function escapeHtml(text) {
    if (text == null) return '';
    return DOMUtils.escapeHtml(String(text));
}

// 格式化数字
function formatNumber(num) {
    return NumberUtils.format(num);
}

// 格式化百分比
function formatPercentage(num) {
    return NumberUtils.formatPercentage(num);
}

// 显示消息
function showMessage(message, type = 'info') {
    MessageUtils.show(message, type);
}

// 防抖函数
function debounce(func, wait) {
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

// 导出到全局
window.Utils = {
    http,
    HttpClient,
    DateUtils,
    NumberUtils,
    DOMUtils,
    MessageUtils,
    StorageUtils,
    ValidationUtils,
    UTILS_CONFIG,
    getCSRFToken,
    escapeHtml,
    formatNumber,
    formatPercentage,
    showMessage,
    debounce
};

// 简化访问
window.$ = DOMUtils.$;
window.$$ = DOMUtils.$$;
window.http = http;