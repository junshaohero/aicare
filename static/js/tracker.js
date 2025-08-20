/**
 * Web Analytics Tracker
 * 用于在用户网站上收集访问数据的跟踪脚本
 */

(function() {
    'use strict';
    
    // 防止重复加载
    if (window.wa && window.wa.initialized) {
        return;
    }
    
    // 跟踪器配置
    const TRACKER_CONFIG = {
        // 数据收集配置
        collection: {
            pageViews: true,
            events: true,
            userAgent: true,
            referrer: true,
            screenResolution: true,
            language: true,
            timezone: true,
            sessionTracking: true
        },
        
        // 发送配置
        sending: {
            batchSize: 10,
            flushInterval: 5000, // 5秒
            retryAttempts: 3,
            retryDelay: 1000 // 1秒
        },
        
        // 隐私配置
        privacy: {
            respectDNT: true,
            anonymizeIP: true,
            cookieConsent: false
        },
        
        // 调试配置
        debug: false
    };
    
    /**
     * Web Analytics 跟踪器类
     */
    class WebAnalyticsTracker {
        constructor() {
            this.config = null;
            this.websiteId = null;
            this.apiUrl = null;
            this.sessionId = null;
            this.userId = null;
            this.pageLoadTime = Date.now();
            this.eventQueue = [];
            this.flushTimer = null;
            this.initialized = false;
            this.isVisible = true;
            this.startTime = Date.now();
            
            // 绑定方法上下文
            this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
            this.handleBeforeUnload = this.handleBeforeUnload.bind(this);
            this.handleHashChange = this.handleHashChange.bind(this);
            this.handleClick = this.handleClick.bind(this);
        }
        
        /**
         * 初始化跟踪器
         * @param {Object} options - 配置选项
         */
        init(options) {
            if (this.initialized) {
                this.log('Tracker already initialized');
                return;
            }
            
            // 检查DNT设置
            if (TRACKER_CONFIG.privacy.respectDNT && this.isDNTEnabled()) {
                this.log('Do Not Track is enabled, skipping initialization');
                return;
            }
            
            // 验证必需参数
            if (!options.websiteId || !options.apiUrl) {
                this.error('Missing required parameters: websiteId and apiUrl');
                return;
            }
            
            this.websiteId = options.websiteId;
            this.apiUrl = options.apiUrl.replace(/\/$/, ''); // 移除末尾斜杠
            this.config = { ...TRACKER_CONFIG, ...options.config };
            
            // 生成会话ID
            this.sessionId = this.generateSessionId();
            
            // 获取或生成用户ID
            this.userId = this.getUserId();
            
            // 绑定事件
            this.bindEvents();
            
            // 开始数据收集
            this.startTracking();
            
            this.initialized = true;
            this.log('Tracker initialized successfully');
        }
        
        /**
         * 开始跟踪
         */
        startTracking() {
            // 跟踪页面浏览
            if (this.config.collection.pageViews) {
                this.trackPageView();
            }
            
            // 启动定时发送
            this.startFlushTimer();
        }
        
        /**
         * 绑定事件监听器
         */
        bindEvents() {
            // 页面可见性变化
            if (typeof document.hidden !== 'undefined') {
                document.addEventListener('visibilitychange', this.handleVisibilityChange);
            }
            
            // 页面卸载
            window.addEventListener('beforeunload', this.handleBeforeUnload);
            
            // Hash变化（SPA路由）
            window.addEventListener('hashchange', this.handleHashChange);
            
            // 点击事件
            document.addEventListener('click', this.handleClick, true);
        }
        
        /**
         * 处理页面可见性变化
         */
        handleVisibilityChange() {
            const isVisible = !document.hidden;
            
            if (isVisible !== this.isVisible) {
                this.isVisible = isVisible;
                
                if (isVisible) {
                    this.log('Page became visible');
                    this.startTime = Date.now();
                } else {
                    this.log('Page became hidden');
                    this.trackTimeOnPage();
                }
            }
        }
        
        /**
         * 处理页面卸载
         */
        handleBeforeUnload() {
            this.trackTimeOnPage();
            this.flush(true); // 强制发送
        }
        
        /**
         * 处理Hash变化
         */
        handleHashChange() {
            if (this.config.collection.pageViews) {
                this.trackPageView();
            }
        }
        
        /**
         * 处理点击事件
         */
        handleClick(event) {
            const target = event.target;
            
            // 跟踪链接点击
            if (target.tagName === 'A' && target.href) {
                this.trackEvent('click', {
                    element: 'link',
                    url: target.href,
                    text: target.textContent.trim().substring(0, 100)
                });
            }
            
            // 跟踪按钮点击
            if (target.tagName === 'BUTTON' || target.type === 'button') {
                this.trackEvent('click', {
                    element: 'button',
                    text: target.textContent.trim().substring(0, 100)
                });
            }
        }
        
        /**
         * 跟踪页面浏览
         * @param {Object} data - 额外数据
         */
        trackPageView(data = {}) {
            const pageData = {
                type: 'pageview',
                url: this.getCurrentURL(),
                title: document.title,
                referrer: this.getReferrer(),
                timestamp: Date.now(),
                ...this.getDeviceInfo(),
                ...this.getUserInfo(),
                ...data
            };
            
            this.addToQueue(pageData);
            this.log('Page view tracked', pageData);
        }
        
        /**
         * 跟踪事件
         * @param {string} eventName - 事件名称
         * @param {Object} data - 事件数据
         */
        trackEvent(eventName, data = {}) {
            if (!this.config.collection.events) {
                return;
            }
            
            const eventData = {
                type: 'event',
                event: eventName,
                url: this.getCurrentURL(),
                timestamp: Date.now(),
                ...this.getDeviceInfo(),
                ...this.getUserInfo(),
                ...data
            };
            
            this.addToQueue(eventData);
            this.log('Event tracked', eventData);
        }
        
        /**
         * 跟踪页面停留时间
         */
        trackTimeOnPage() {
            if (!this.isVisible) return;
            
            const timeOnPage = Date.now() - this.startTime;
            
            if (timeOnPage > 1000) { // 至少1秒
                this.trackEvent('time_on_page', {
                    duration: timeOnPage
                });
            }
        }
        
        /**
         * 添加数据到队列
         * @param {Object} data - 数据
         */
        addToQueue(data) {
            // 添加通用字段
            const enrichedData = {
                website_id: this.websiteId,
                session_id: this.sessionId,
                user_id: this.userId,
                ...data
            };
            
            this.eventQueue.push(enrichedData);
            
            // 检查是否需要立即发送
            if (this.eventQueue.length >= this.config.sending.batchSize) {
                this.flush();
            }
        }
        
        /**
         * 发送队列中的数据
         * @param {boolean} force - 是否强制发送
         */
        async flush(force = false) {
            if (this.eventQueue.length === 0) {
                return;
            }
            
            const data = [...this.eventQueue];
            this.eventQueue = [];
            
            try {
                await this.sendData(data, force);
                this.log(`Sent ${data.length} events`);
            } catch (error) {
                this.error('Failed to send data', error);
                
                // 重新加入队列（如果不是强制发送）
                if (!force) {
                    this.eventQueue.unshift(...data);
                }
            }
        }
        
        /**
         * 发送数据到服务器
         * @param {Array} data - 数据数组
         * @param {boolean} force - 是否强制发送
         */
        async sendData(data, force = false) {
            const url = `${this.apiUrl}/api/track`;
            
            const options = {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ events: data })
            };
            
            // 如果是强制发送（页面卸载），使用sendBeacon
            if (force && navigator.sendBeacon) {
                const blob = new Blob([options.body], { type: 'application/json' });
                navigator.sendBeacon(url, blob);
                return;
            }
            
            // 普通发送
            const response = await fetch(url, options);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            return response.json();
        }
        
        /**
         * 启动定时发送
         */
        startFlushTimer() {
            if (this.flushTimer) {
                clearInterval(this.flushTimer);
            }
            
            this.flushTimer = setInterval(() => {
                // 只在页面可见时发送数据
                if (!document.hidden) {
                    this.flush();
                }
            }, this.config.sending.flushInterval);
        }
        
        /**
         * 停止定时发送
         */
        stopFlushTimer() {
            if (this.flushTimer) {
                clearInterval(this.flushTimer);
                this.flushTimer = null;
            }
        }
        
        /**
         * 获取当前URL
         * @returns {string} 当前URL
         */
        getCurrentURL() {
            return window.location.href;
        }
        
        /**
         * 获取引用页面
         * @returns {string} 引用页面URL
         */
        getReferrer() {
            return document.referrer || '';
        }
        
        /**
         * 获取设备信息
         * @returns {Object} 设备信息
         */
        getDeviceInfo() {
            const info = {};
            
            if (this.config.collection.userAgent) {
                info.user_agent = navigator.userAgent;
            }
            
            if (this.config.collection.screenResolution) {
                info.screen_width = screen.width;
                info.screen_height = screen.height;
                info.viewport_width = window.innerWidth;
                info.viewport_height = window.innerHeight;
            }
            
            if (this.config.collection.language) {
                info.language = navigator.language || navigator.userLanguage;
            }
            
            if (this.config.collection.timezone) {
                try {
                    // 兼容旧浏览器的时区获取
                    if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
                        try {
                            info.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
                        } catch (e) {
                            info.timezone = new Date().getTimezoneOffset();
                        }
                    } else {
                        info.timezone = new Date().getTimezoneOffset();
                    }
                } catch (e) {
                    info.timezone = 'Unknown';
                }
            }
            
            return info;
        }
        
        /**
         * 获取用户信息
         * @returns {Object} 用户信息
         */
        getUserInfo() {
            return {
                session_id: this.sessionId,
                user_id: this.userId
            };
        }
        
        /**
         * 生成会话ID
         * @returns {string} 会话ID
         */
        generateSessionId() {
            return 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        }
        
        /**
         * 获取或生成用户ID
         * @returns {string} 用户ID
         */
        getUserId() {
            const storageKey = 'wa_user_id';
            
            // 使用更安全的ID生成和存储
            try {
                let userId = localStorage.getItem(storageKey);
                
                if (!userId) {
                    // 生成加密安全的随机ID
                    const array = new Uint8Array(16);
                    if (window.crypto && window.crypto.getRandomValues) {
                        window.crypto.getRandomValues(array);
                        userId = 'user_' + Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
                    } else {
                        // 回退到时间戳+随机数
                        userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                    }
                    
                    // 直接存储，不使用弱加密
                    // 真正的安全应该在服务端处理敏感数据
                    localStorage.setItem(storageKey, userId);
                }
                
                return userId;
            } catch (e) {
                // localStorage不可用，生成临时ID
                if (window.crypto && window.crypto.getRandomValues) {
                    const array = new Uint8Array(8);
                    window.crypto.getRandomValues(array);
                    return 'temp_' + Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
                }
                return 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            }
        }
        
        /**
         * 检查是否启用了DNT
         * @returns {boolean} 是否启用DNT
         */
        isDNTEnabled() {
            return navigator.doNotTrack === '1' || 
                   navigator.doNotTrack === 'yes' || 
                   navigator.msDoNotTrack === '1' || 
                   window.doNotTrack === '1';
        }
        
        /**
         * 日志输出
         * @param {string} message - 消息
         * @param {*} data - 数据
         */
        log(message, data) {
            if (this.config.debug) {
                console.log('[WebAnalytics]', message, data || '');
            }
        }
        
        /**
         * 错误输出
         * @param {string} message - 消息
         * @param {*} error - 错误
         */
        error(message, error) {
            if (this.config.debug) {
                console.error('[WebAnalytics]', message, error || '');
            }
        }
        
        /**
         * 清理资源
         */
        cleanup() {
            this.stopFlushTimer();
            
            // 移除事件监听器
            document.removeEventListener('visibilitychange', this.handleVisibilityChange);
            window.removeEventListener('beforeunload', this.handleBeforeUnload);
            window.removeEventListener('hashchange', this.handleHashChange);
            document.removeEventListener('click', this.handleClick, true);
            
            // 发送剩余数据
            this.flush(true);
            
            this.log('Tracker cleaned up');
        }
    }
    
    // 创建全局实例
    const tracker = new WebAnalyticsTracker();
    
    // 导出到全局
    window.wa = {
        init: tracker.init.bind(tracker),
        trackPageView: tracker.trackPageView.bind(tracker),
        trackEvent: tracker.trackEvent.bind(tracker),
        flush: tracker.flush.bind(tracker),
        cleanup: tracker.cleanup.bind(tracker),
        initialized: false
    };
    
    // 标记为已初始化
    Object.defineProperty(window.wa, 'initialized', {
        get: function() {
            return tracker.initialized;
        }
    });
    
    // 自动处理页面卸载
    window.addEventListener('beforeunload', () => {
        if (tracker.initialized) {
            tracker.cleanup();
        }
    });
    
})();