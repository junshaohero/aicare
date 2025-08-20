/**
 * 全局错误处理器
 * 提供统一的错误处理和重试机制
 */

class ErrorHandler {
    constructor() {
        this.retryConfig = {
            maxAttempts: 3,
            delayMs: 1000,
            backoffMultiplier: 2
        };
        
        this.errorLog = [];
        this.maxLogSize = 100;
        
        this.setupGlobalHandlers();
    }
    
    /**
     * 设置全局错误处理器
     */
    setupGlobalHandlers() {
        // 捕获未处理的Promise错误
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError({
                type: 'unhandledrejection',
                error: event.reason,
                promise: event.promise
            });
            // 阻止默认行为（控制台错误）
            event.preventDefault();
        });
        
        // 捕获全局错误
        window.addEventListener('error', (event) => {
            this.handleError({
                type: 'error',
                error: event.error,
                message: event.message,
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno
            });
        });
    }
    
    /**
     * 处理错误
     */
    handleError(errorInfo) {
        // 记录错误
        this.logError(errorInfo);
        
        // 根据错误类型处理
        if (errorInfo.type === 'network') {
            this.handleNetworkError(errorInfo);
        } else if (errorInfo.type === 'validation') {
            this.handleValidationError(errorInfo);
        } else if (errorInfo.type === 'auth') {
            this.handleAuthError(errorInfo);
        } else {
            this.handleGenericError(errorInfo);
        }
    }
    
    /**
     * 处理网络错误
     */
    handleNetworkError(errorInfo) {
        const message = this.getNetworkErrorMessage(errorInfo.status);
        
        if (errorInfo.retryable !== false) {
            // 显示重试提示
            if (window.Utils && window.Utils.showMessage) {
                window.Utils.showMessage(`${message}. 正在重试...`, 'warning');
            }
        } else {
            // 显示错误
            if (window.Utils && window.Utils.showMessage) {
                window.Utils.showMessage(message, 'error');
            }
        }
    }
    
    /**
     * 处理验证错误
     */
    handleValidationError(errorInfo) {
        const message = errorInfo.message || '输入验证失败';
        if (window.Utils && window.Utils.showMessage) {
            window.Utils.showMessage(message, 'warning');
        }
    }
    
    /**
     * 处理认证错误
     */
    handleAuthError(errorInfo) {
        const message = errorInfo.message || '认证失败，请重新登录';
        if (window.Utils && window.Utils.showMessage) {
            window.Utils.showMessage(message, 'error');
        }
        
        // 可选：重定向到登录页
        if (errorInfo.status === 401) {
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
        }
    }
    
    /**
     * 处理通用错误
     */
    handleGenericError(errorInfo) {
        const message = errorInfo.message || '发生未知错误';
        console.error('Generic error:', errorInfo);
        
        if (window.Utils && window.Utils.showMessage) {
            window.Utils.showMessage(message, 'error');
        }
    }
    
    /**
     * 获取网络错误消息
     */
    getNetworkErrorMessage(status) {
        const messages = {
            0: '网络连接失败',
            400: '请求参数错误',
            401: '未授权，请登录',
            403: '访问被拒绝',
            404: '请求的资源不存在',
            408: '请求超时',
            429: '请求过于频繁',
            500: '服务器内部错误',
            502: '网关错误',
            503: '服务暂时不可用',
            504: '网关超时'
        };
        
        return messages[status] || `网络错误 (${status})`;
    }
    
    /**
     * 记录错误
     */
    logError(errorInfo) {
        const logEntry = {
            ...errorInfo,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            url: window.location.href
        };
        
        this.errorLog.push(logEntry);
        
        // 限制日志大小
        if (this.errorLog.length > this.maxLogSize) {
            this.errorLog.shift();
        }
        
        // 开发环境输出到控制台
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            console.error('Error logged:', logEntry);
        }
    }
    
    /**
     * 带重试的fetch包装器
     */
    async fetchWithRetry(url, options = {}, retryOptions = {}) {
        const config = { ...this.retryConfig, ...retryOptions };
        let lastError;
        
        for (let attempt = 0; attempt < config.maxAttempts; attempt++) {
            try {
                const response = await fetch(url, {
                    ...options,
                    signal: this.createTimeoutSignal(options.timeout || 30000)
                });
                
                if (!response.ok && response.status >= 500) {
                    // 服务器错误，可能需要重试
                    throw new Error(`Server error: ${response.status}`);
                }
                
                return response;
            } catch (error) {
                lastError = error;
                
                // 检查是否应该重试
                if (!this.shouldRetry(error, attempt, config)) {
                    break;
                }
                
                // 等待后重试
                const delay = config.delayMs * Math.pow(config.backoffMultiplier, attempt);
                await this.delay(delay);
            }
        }
        
        // 所有重试都失败
        this.handleError({
            type: 'network',
            error: lastError,
            url: url,
            retryable: false
        });
        
        throw lastError;
    }
    
    /**
     * 判断是否应该重试
     */
    shouldRetry(error, attempt, config) {
        // 已达到最大重试次数
        if (attempt >= config.maxAttempts - 1) {
            return false;
        }
        
        // 网络错误或超时可以重试
        if (error.name === 'NetworkError' || error.name === 'TimeoutError' || error.name === 'AbortError') {
            return true;
        }
        
        // 服务器错误可以重试
        if (error.message && error.message.includes('Server error')) {
            return true;
        }
        
        return false;
    }
    
    /**
     * 创建超时信号
     */
    createTimeoutSignal(timeoutMs) {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), timeoutMs);
        return controller.signal;
    }
    
    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    /**
     * 获取错误日志
     */
    getErrorLog() {
        return [...this.errorLog];
    }
    
    /**
     * 清空错误日志
     */
    clearErrorLog() {
        this.errorLog = [];
    }
    
    /**
     * 发送错误报告到服务器
     */
    async reportErrors() {
        if (this.errorLog.length === 0) {
            return;
        }
        
        try {
            const response = await fetch('/api/error-report', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    errors: this.errorLog,
                    timestamp: new Date().toISOString()
                })
            });
            
            if (response.ok) {
                this.clearErrorLog();
            }
        } catch (error) {
            console.error('Failed to report errors:', error);
        }
    }
}

// 创建全局实例
window.errorHandler = new ErrorHandler();

// 导出到Utils
if (window.Utils) {
    window.Utils.errorHandler = window.errorHandler;
    window.Utils.fetchWithRetry = window.errorHandler.fetchWithRetry.bind(window.errorHandler);
}