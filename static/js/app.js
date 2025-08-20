/**
 * 主应用程序入口文件
 * 负责全局初始化和通用功能
 */

// 应用程序配置
const APP_CONFIG = {
    // 应用信息
    name: 'WebAnalytics',
    version: '1.0.0',
    
    // 主题配置
    theme: {
        default: 'light',
        storageKey: 'wa_theme'
    },
    
    // 语言配置
    language: {
        default: 'en',
        storageKey: 'wa_language'
    },
    
    // 自动刷新配置
    autoRefresh: {
        default: true,
        interval: 30000, // 30秒
        storageKey: 'wa_auto_refresh'
    },
    
    // 图表配置
    charts: {
        colors: {
            primary: '#007bff',
            success: '#28a745',
            warning: '#ffc107',
            danger: '#dc3545',
            info: '#17a2b8',
            light: '#f8f9fa',
            dark: '#343a40'
        },
        gradients: {
            blue: ['#667eea', '#764ba2'],
            green: ['#11998e', '#38ef7d'],
            orange: ['#ff9a9e', '#fecfef'],
            purple: ['#a8edea', '#fed6e3']
        }
    },
    
    // 动画配置
    animations: {
        duration: 300,
        easing: 'ease-in-out'
    }
};

/**
 * 主应用程序类
 */
class WebAnalyticsApp {
    constructor() {
        this.initialized = false;
        this.currentTheme = 'light';
        this.currentLanguage = 'en';
        this.autoRefreshEnabled = true;
        this.autoRefreshTimer = null;
        this.pageManagers = new Map();
        
        // 绑定方法
        this.handleThemeChange = this.handleThemeChange.bind(this);
        this.handleLanguageChange = this.handleLanguageChange.bind(this);
        this.handleAutoRefreshToggle = this.handleAutoRefreshToggle.bind(this);
        this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
        this.handleBeforeUnload = this.handleBeforeUnload.bind(this);
    }
    
    /**
     * 初始化应用程序
     */
    async init() {
        if (this.initialized) {
            return;
        }
        
        try {
            console.log(`Initializing ${APP_CONFIG.name} v${APP_CONFIG.version}`);
            
            // 加载用户设置
            this.loadUserSettings();
            
            // 初始化主题
            this.initTheme();
            
            // 初始化语言
            this.initLanguage();
            
            // 绑定全局事件
            this.bindGlobalEvents();
            
            // 初始化通用UI组件
            this.initCommonComponents();
            
            // 初始化页面特定功能
            this.initPageSpecificFeatures();
            
            // 启动自动刷新
            this.initAutoRefresh();
            
            this.initialized = true;
            console.log('Application initialized successfully');
            
            // 触发初始化完成事件
            this.dispatchEvent('app:initialized');
            
        } catch (error) {
            console.error('Failed to initialize application:', error);
            Utils.MessageUtils.error('Failed to initialize application');
        }
    }
    
    /**
     * 加载用户设置
     */
    loadUserSettings() {
        this.currentTheme = Utils.StorageUtils.get(
            APP_CONFIG.theme.storageKey,
            APP_CONFIG.theme.default
        );
        
        this.currentLanguage = Utils.StorageUtils.get(
            APP_CONFIG.language.storageKey,
            APP_CONFIG.language.default
        );
        
        this.autoRefreshEnabled = Utils.StorageUtils.get(
            APP_CONFIG.autoRefresh.storageKey,
            APP_CONFIG.autoRefresh.default
        );
    }
    
    /**
     * 初始化主题
     */
    initTheme() {
        // 设置初始主题
        this.setTheme(this.currentTheme);
        
        // 绑定主题切换器
        const themeToggle = Utils.DOMUtils.$('#theme-toggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', this.handleThemeChange);
            this.updateThemeToggle();
        }
        
        // 监听系统主题变化（兼容旧浏览器）
        if (window.matchMedia) {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            if (mediaQuery.addEventListener) {
                mediaQuery.addEventListener('change', (e) => {
                    if (this.currentTheme === 'auto') {
                        this.applyTheme(e.matches ? 'dark' : 'light');
                    }
                });
            } else if (mediaQuery.addListener) {
                // 兼容旧版Safari
                mediaQuery.addListener((e) => {
                    if (this.currentTheme === 'auto') {
                        this.applyTheme(e.matches ? 'dark' : 'light');
                    }
                });
            }
        }
    }
    
    /**
     * 设置主题
     * @param {string} theme - 主题名称 (light, dark, auto)
     */
    setTheme(theme) {
        this.currentTheme = theme;
        Utils.StorageUtils.set(APP_CONFIG.theme.storageKey, theme);
        
        let actualTheme = theme;
        if (theme === 'auto') {
            actualTheme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
        }
        
        this.applyTheme(actualTheme);
        this.updateThemeToggle();
        
        // 触发主题变化事件
        this.dispatchEvent('app:theme-changed', { theme: actualTheme });
    }
    
    /**
     * 应用主题
     * @param {string} theme - 主题名称
     */
    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        document.body.className = document.body.className.replace(/theme-\w+/g, '');
        document.body.classList.add(`theme-${theme}`);
    }
    
    /**
     * 更新主题切换器
     */
    updateThemeToggle() {
        const themeToggle = Utils.DOMUtils.$('#theme-toggle');
        if (!themeToggle) return;
        
        const icon = themeToggle.querySelector('i');
        if (icon) {
            icon.className = this.currentTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        }
        
        themeToggle.title = this.currentTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    }
    
    /**
     * 处理主题变化
     */
    handleThemeChange() {
        const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme);
    }
    
    /**
     * 初始化语言
     */
    initLanguage() {
        // 设置初始语言
        this.setLanguage(this.currentLanguage);
        
        // 绑定语言选择器
        const languageSelect = Utils.DOMUtils.$('#language-select');
        if (languageSelect) {
            languageSelect.value = this.currentLanguage;
            languageSelect.addEventListener('change', this.handleLanguageChange);
        }
    }
    
    /**
     * 设置语言
     * @param {string} language - 语言代码
     */
    setLanguage(language) {
        this.currentLanguage = language;
        Utils.StorageUtils.set(APP_CONFIG.language.storageKey, language);
        
        document.documentElement.lang = language;
        
        // 触发语言变化事件
        this.dispatchEvent('app:language-changed', { language });
    }
    
    /**
     * 处理语言变化
     * @param {Event} event - 事件对象
     */
    handleLanguageChange(event) {
        this.setLanguage(event.target.value);
    }
    
    /**
     * 初始化自动刷新
     */
    initAutoRefresh() {
        // 绑定自动刷新切换器
        const autoRefreshToggle = Utils.DOMUtils.$('#auto-refresh-toggle');
        if (autoRefreshToggle) {
            autoRefreshToggle.checked = this.autoRefreshEnabled;
            autoRefreshToggle.addEventListener('change', this.handleAutoRefreshToggle);
        }
        
        // 启动自动刷新
        if (this.autoRefreshEnabled) {
            this.startAutoRefresh();
        }
    }
    
    /**
     * 启动自动刷新
     */
    startAutoRefresh() {
        this.stopAutoRefresh();
        
        if (this.autoRefreshEnabled && !document.hidden) {
            this.autoRefreshTimer = setInterval(() => {
                this.dispatchEvent('app:auto-refresh');
            }, APP_CONFIG.autoRefresh.interval);
        }
    }
    
    /**
     * 停止自动刷新
     */
    stopAutoRefresh() {
        if (this.autoRefreshTimer) {
            clearInterval(this.autoRefreshTimer);
            this.autoRefreshTimer = null;
        }
    }
    
    /**
     * 处理自动刷新切换
     * @param {Event} event - 事件对象
     */
    handleAutoRefreshToggle(event) {
        this.autoRefreshEnabled = event.target.checked;
        Utils.StorageUtils.set(APP_CONFIG.autoRefresh.storageKey, this.autoRefreshEnabled);
        
        if (this.autoRefreshEnabled) {
            this.startAutoRefresh();
        } else {
            this.stopAutoRefresh();
        }
        
        // 触发自动刷新状态变化事件
        this.dispatchEvent('app:auto-refresh-toggled', { enabled: this.autoRefreshEnabled });
    }
    
    /**
     * 绑定全局事件
     */
    bindGlobalEvents() {
        // 保存事件处理器引用以便清理
        this.eventHandlers = {
            visibilitychange: this.handleVisibilityChange.bind(this),
            beforeunload: this.handleBeforeUnload.bind(this),
            resize: Utils.debounce(() => {
                this.dispatchEvent('app:resize');
            }, 250),
            keydown: (event) => {
                this.handleKeyboardShortcuts(event);
            },
            error: (event) => {
                console.error('Global error:', event.error);
                this.dispatchEvent('app:error', { error: event.error });
            },
            unhandledrejection: (event) => {
                console.error('Unhandled promise rejection:', event.reason);
                this.dispatchEvent('app:error', { error: event.reason });
            }
        };
        
        // 页面可见性变化
        document.addEventListener('visibilitychange', this.eventHandlers.visibilitychange);
        
        // 页面卸载前
        window.addEventListener('beforeunload', this.eventHandlers.beforeunload);
        
        // 窗口大小变化
        window.addEventListener('resize', this.eventHandlers.resize);
        
        // 键盘快捷键
        document.addEventListener('keydown', this.eventHandlers.keydown);
        
        // 全局错误处理
        window.addEventListener('error', this.eventHandlers.error);
        
        // 未处理的Promise拒绝
        window.addEventListener('unhandledrejection', this.eventHandlers.unhandledrejection);
    }
    
    /**
     * 处理页面可见性变化
     */
    handleVisibilityChange() {
        if (document.hidden) {
            this.stopAutoRefresh();
        } else {
            if (this.autoRefreshEnabled) {
                this.startAutoRefresh();
            }
            // 页面重新可见时刷新数据
            this.dispatchEvent('app:page-visible');
        }
    }
    
    /**
     * 处理页面卸载前
     */
    handleBeforeUnload() {
        this.cleanup();
    }
    
    /**
     * 处理键盘快捷键
     * @param {KeyboardEvent} event - 键盘事件
     */
    handleKeyboardShortcuts(event) {
        // Ctrl/Cmd + K: 搜索
        if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
            event.preventDefault();
            this.dispatchEvent('app:search-shortcut');
        }
        
        // Ctrl/Cmd + R: 刷新
        if ((event.ctrlKey || event.metaKey) && event.key === 'r') {
            event.preventDefault();
            this.dispatchEvent('app:refresh-shortcut');
        }
        
        // Ctrl/Cmd + D: 切换主题
        if ((event.ctrlKey || event.metaKey) && event.key === 'd') {
            event.preventDefault();
            this.handleThemeChange();
        }
        
        // ESC: 关闭模态框
        if (event.key === 'Escape') {
            this.dispatchEvent('app:escape-pressed');
        }
    }
    
    /**
     * 初始化通用UI组件
     */
    initCommonComponents() {
        // 初始化工具提示
        this.initTooltips();
        
        // 初始化下拉菜单
        this.initDropdowns();
        
        // 初始化模态框
        this.initModals();
        
        // 初始化表单验证
        this.initFormValidation();
        
        // 初始化加载指示器
        this.initLoadingIndicators();
    }
    
    /**
     * 初始化工具提示
     */
    initTooltips() {
        const tooltipElements = Utils.DOMUtils.$$('[data-tooltip]');
        tooltipElements.forEach(element => {
            element.addEventListener('mouseenter', (event) => {
                this.showTooltip(event.target);
            });
            
            element.addEventListener('mouseleave', (event) => {
                this.hideTooltip(event.target);
            });
        });
    }
    
    /**
     * 显示工具提示
     * @param {Element} element - 目标元素
     */
    showTooltip(element) {
        const text = element.getAttribute('data-tooltip');
        if (!text) return;
        
        const tooltip = Utils.DOMUtils.createElement('div', {
            className: 'tooltip-popup',
            style: 'position: absolute; z-index: 9999; background: #333; color: white; padding: 8px 12px; border-radius: 4px; font-size: 12px; white-space: nowrap; pointer-events: none;'
        }, Utils.DOMUtils.escapeHtml(text));
        
        document.body.appendChild(tooltip);
        
        const rect = element.getBoundingClientRect();
        tooltip.style.left = `${rect.left + rect.width / 2 - tooltip.offsetWidth / 2}px`;
        tooltip.style.top = `${rect.top - tooltip.offsetHeight - 8}px`;
        
        element._tooltip = tooltip;
    }
    
    /**
     * 隐藏工具提示
     * @param {Element} element - 目标元素
     */
    hideTooltip(element) {
        if (element._tooltip) {
            element._tooltip.remove();
            delete element._tooltip;
        }
    }
    
    /**
     * 初始化下拉菜单
     */
    initDropdowns() {
        const dropdownToggles = Utils.DOMUtils.$$('[data-dropdown-toggle]');
        dropdownToggles.forEach(toggle => {
            toggle.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                this.toggleDropdown(toggle);
            });
        });
        
        // 点击外部关闭下拉菜单
        document.addEventListener('click', () => {
            this.closeAllDropdowns();
        });
    }
    
    /**
     * 切换下拉菜单
     * @param {Element} toggle - 切换按钮
     */
    toggleDropdown(toggle) {
        const targetId = toggle.getAttribute('data-dropdown-toggle');
        const dropdown = Utils.DOMUtils.$(`#${targetId}`);
        
        if (!dropdown) return;
        
        const isOpen = dropdown.classList.contains('show');
        
        // 关闭所有其他下拉菜单
        this.closeAllDropdowns();
        
        if (!isOpen) {
            dropdown.classList.add('show');
            toggle.setAttribute('aria-expanded', 'true');
        }
    }
    
    /**
     * 关闭所有下拉菜单
     */
    closeAllDropdowns() {
        const dropdowns = Utils.DOMUtils.$$('.dropdown-menu.show');
        dropdowns.forEach(dropdown => {
            dropdown.classList.remove('show');
            const toggle = Utils.DOMUtils.$(`[data-dropdown-toggle="${dropdown.id}"]`);
            if (toggle) {
                toggle.setAttribute('aria-expanded', 'false');
            }
        });
    }
    
    /**
     * 初始化模态框
     */
    initModals() {
        const modalTriggers = Utils.DOMUtils.$$('[data-modal-target]');
        modalTriggers.forEach(trigger => {
            trigger.addEventListener('click', (event) => {
                event.preventDefault();
                const targetId = trigger.getAttribute('data-modal-target');
                this.showModal(targetId);
            });
        });
        
        const modalCloses = Utils.DOMUtils.$$('[data-modal-close]');
        modalCloses.forEach(close => {
            close.addEventListener('click', (event) => {
                event.preventDefault();
                this.hideModal(close.closest('.modal'));
            });
        });
        
        // ESC键关闭模态框
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                this.hideAllModals();
            }
        });
    }
    
    /**
     * 显示模态框
     * @param {string} modalId - 模态框ID
     */
    showModal(modalId) {
        const modal = Utils.DOMUtils.$(`#${modalId}`);
        if (!modal) return;
        
        modal.style.display = 'block';
        modal.classList.add('show');
        document.body.classList.add('modal-open');
        
        // 聚焦到第一个可聚焦元素
        const focusable = modal.querySelector('input, button, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusable) {
            focusable.focus();
        }
        
        // 触发模态框显示事件
        this.dispatchEvent('app:modal-shown', { modalId });
    }
    
    /**
     * 隐藏模态框
     * @param {Element} modal - 模态框元素
     */
    hideModal(modal) {
        if (!modal) return;
        
        modal.style.display = 'none';
        modal.classList.remove('show');
        document.body.classList.remove('modal-open');
        
        // 触发模态框隐藏事件
        this.dispatchEvent('app:modal-hidden', { modalId: modal.id });
    }
    
    /**
     * 隐藏所有模态框
     */
    hideAllModals() {
        const modals = Utils.DOMUtils.$$('.modal.show');
        modals.forEach(modal => this.hideModal(modal));
    }
    
    /**
     * 初始化表单验证
     */
    initFormValidation() {
        const forms = Utils.DOMUtils.$$('form[data-validate]');
        forms.forEach(form => {
            form.addEventListener('submit', (event) => {
                if (!this.validateForm(form)) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            });
            
            // 实时验证
            const inputs = form.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                input.addEventListener('blur', () => {
                    this.validateField(input);
                });
                
                input.addEventListener('input', () => {
                    this.clearFieldError(input);
                });
            });
        });
    }
    
    /**
     * 验证表单
     * @param {Element} form - 表单元素
     * @returns {boolean} 是否有效
     */
    validateForm(form) {
        let isValid = true;
        const inputs = form.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            if (!this.validateField(input)) {
                isValid = false;
            }
        });
        
        return isValid;
    }
    
    /**
     * 验证字段
     * @param {Element} field - 字段元素
     * @returns {boolean} 是否有效
     */
    validateField(field) {
        const value = field.value.trim();
        const rules = field.getAttribute('data-rules');
        
        if (!rules) return true;
        
        const ruleList = rules.split('|');
        
        for (const rule of ruleList) {
            const [ruleName, ruleValue] = rule.split(':');
            
            switch (ruleName) {
                case 'required':
                    if (!value) {
                        this.showFieldError(field, 'This field is required');
                        return false;
                    }
                    break;
                
                case 'email':
                    if (value && !Utils.ValidationUtils.isValidEmail(value)) {
                        this.showFieldError(field, 'Please enter a valid email address');
                        return false;
                    }
                    break;
                
                case 'url':
                    if (value && !Utils.ValidationUtils.isValidUrl(value)) {
                        this.showFieldError(field, 'Please enter a valid URL');
                        return false;
                    }
                    break;
                
                case 'min':
                    if (value.length < parseInt(ruleValue)) {
                        this.showFieldError(field, `Minimum length is ${ruleValue} characters`);
                        return false;
                    }
                    break;
                
                case 'max':
                    if (value.length > parseInt(ruleValue)) {
                        this.showFieldError(field, `Maximum length is ${ruleValue} characters`);
                        return false;
                    }
                    break;
            }
        }
        
        this.clearFieldError(field);
        return true;
    }
    
    /**
     * 显示字段错误
     * @param {Element} field - 字段元素
     * @param {string} message - 错误消息
     */
    showFieldError(field, message) {
        field.classList.add('is-invalid');
        
        let errorElement = field.parentNode.querySelector('.invalid-feedback');
        if (!errorElement) {
            errorElement = Utils.DOMUtils.createElement('div', {
                className: 'invalid-feedback'
            });
            field.parentNode.appendChild(errorElement);
        }
        
        errorElement.textContent = message;
    }
    
    /**
     * 清除字段错误
     * @param {Element} field - 字段元素
     */
    clearFieldError(field) {
        field.classList.remove('is-invalid');
        
        const errorElement = field.parentNode.querySelector('.invalid-feedback');
        if (errorElement) {
            errorElement.remove();
        }
    }
    
    /**
     * 初始化加载指示器
     */
    initLoadingIndicators() {
        // 为所有带有data-loading属性的按钮添加加载状态
        const loadingButtons = Utils.DOMUtils.$$('button[data-loading]');
        loadingButtons.forEach(button => {
            button.addEventListener('click', () => {
                this.setButtonLoading(button, true);
            });
        });
    }
    
    /**
     * 设置按钮加载状态
     * @param {Element} button - 按钮元素
     * @param {boolean} loading - 是否加载中
     */
    setButtonLoading(button, loading) {
        if (loading) {
            button.disabled = true;
            button.classList.add('loading');
            
            const originalText = button.textContent;
            button.setAttribute('data-original-text', originalText);
            
            const loadingText = button.getAttribute('data-loading') || 'Loading...';
            button.innerHTML = `<i class="fas fa-spinner fa-spin me-2"></i>${loadingText}`;
        } else {
            button.disabled = false;
            button.classList.remove('loading');
            
            const originalText = button.getAttribute('data-original-text');
            if (originalText) {
                button.textContent = originalText;
                button.removeAttribute('data-original-text');
            }
        }
    }
    
    /**
     * 初始化页面特定功能
     */
    initPageSpecificFeatures() {
        const currentPage = this.getCurrentPage();
        
        switch (currentPage) {
            case 'dashboard':
                this.initDashboardFeatures();
                break;
            case 'analytics':
                this.initAnalyticsFeatures();
                break;
            case 'reports':
                this.initReportsFeatures();
                break;
            case 'websites':
                this.initWebsitesFeatures();
                break;
            case 'settings':
                this.initSettingsFeatures();
                break;
        }
    }
    
    /**
     * 获取当前页面
     * @returns {string} 页面名称
     */
    getCurrentPage() {
        const path = window.location.pathname;
        const segments = path.split('/').filter(segment => segment);
        return segments[segments.length - 1] || 'dashboard';
    }
    
    /**
     * 初始化仪表板功能
     */
    initDashboardFeatures() {
        if (typeof DashboardManager !== 'undefined') {
            const manager = new DashboardManager();
            this.pageManagers.set('dashboard', manager);
        }
    }
    
    /**
     * 初始化分析功能
     */
    initAnalyticsFeatures() {
        if (typeof AnalyticsManager !== 'undefined') {
            const manager = new AnalyticsManager();
            this.pageManagers.set('analytics', manager);
        }
    }
    
    /**
     * 初始化报告功能
     */
    initReportsFeatures() {
        if (typeof ReportsManager !== 'undefined') {
            const manager = new ReportsManager();
            this.pageManagers.set('reports', manager);
        }
    }
    
    /**
     * 初始化网站管理功能
     */
    initWebsitesFeatures() {
        if (typeof WebsitesManager !== 'undefined') {
            const manager = new WebsitesManager();
            this.pageManagers.set('websites', manager);
        }
    }
    
    /**
     * 初始化设置功能
     */
    initSettingsFeatures() {
        if (typeof SettingsManager !== 'undefined') {
            const manager = new SettingsManager();
            this.pageManagers.set('settings', manager);
        }
    }
    
    /**
     * 分发自定义事件
     * @param {string} eventName - 事件名称
     * @param {Object} detail - 事件详情
     */
    dispatchEvent(eventName, detail = {}) {
        const event = new CustomEvent(eventName, {
            detail,
            bubbles: true,
            cancelable: true
        });
        
        document.dispatchEvent(event);
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        // 停止自动刷新
        this.stopAutoRefresh();
        
        // 清理全局事件监听器
        if (this.eventHandlers) {
            document.removeEventListener('visibilitychange', this.eventHandlers.visibilitychange);
            window.removeEventListener('beforeunload', this.eventHandlers.beforeunload);
            window.removeEventListener('resize', this.eventHandlers.resize);
            document.removeEventListener('keydown', this.eventHandlers.keydown);
            window.removeEventListener('error', this.eventHandlers.error);
            window.removeEventListener('unhandledrejection', this.eventHandlers.unhandledrejection);
            this.eventHandlers = null;
        }
        
        // 清理页面管理器
        this.pageManagers.forEach(manager => {
            if (manager && typeof manager.cleanup === 'function') {
                manager.cleanup();
            }
        });
        this.pageManagers.clear();
        
        // 清理工具提示
        const tooltips = Utils.DOMUtils.$$('.tooltip-popup');
        tooltips.forEach(tooltip => tooltip.remove());
        
        console.log('Application cleaned up');
    }
}

// 防抖函数
Utils.debounce = function(func, wait, immediate) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func(...args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func(...args);
    };
};

// 节流函数
Utils.throttle = function(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
};

// 创建全局应用实例
const app = new WebAnalyticsApp();

// 导出到全局
window.WebAnalyticsApp = WebAnalyticsApp;
window.app = app;
window.APP_CONFIG = APP_CONFIG;

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
} else {
    app.init();
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => app.cleanup());