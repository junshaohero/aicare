/**
 * 仪表板页面JavaScript逻辑
 * 处理数据可视化、实时更新、网站选择等功能
 */

// 仪表板配置
const DASHBOARD_CONFIG = {
    // 自动刷新间隔（毫秒）
    refreshInterval: 30000,
    
    // 图表配置
    charts: {
        // 访问趋势图配置
        visitTrend: {
            type: 'line',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                x: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Date'
                    }
                },
                y: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Visits'
                    },
                    beginAtZero: true
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        },
        
        // 流量来源饼图配置
        trafficSources: {
            type: 'doughnut',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'right'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    },
    
    // 颜色配置
    colors: {
        primary: '#007bff',
        success: '#28a745',
        warning: '#ffc107',
        danger: '#dc3545',
        info: '#17a2b8',
        light: '#f8f9fa',
        dark: '#343a40',
        gradient: {
            blue: ['#007bff', '#0056b3'],
            green: ['#28a745', '#1e7e34'],
            orange: ['#fd7e14', '#e55100'],
            red: ['#dc3545', '#c82333']
        }
    },
    
    // 数据更新配置
    dataUpdate: {
        batchSize: 100,
        maxRetries: 3,
        retryDelay: 1000
    }
};

/**
 * 仪表板管理器类
 */
class DashboardManager {
    constructor() {
        this.charts = {};
        this.refreshTimer = null;
        this.isAutoRefreshEnabled = true;
        this.currentWebsiteId = null;
        this.currentDateRange = '7d';
        this.isLoading = false;
        
        this.init();
    }
    
    /**
     * 初始化仪表板
     */
    init() {
        this.bindEvents();
        this.initWebsiteSelector();
        this.initDateRangeSelector();
        this.initCharts();
        this.loadInitialData();
        this.startAutoRefresh();
        
        console.log('DashboardManager initialized');
    }
    
    /**
     * 绑定事件
     */
    bindEvents() {
        // 网站选择器
        const websiteSelector = Utils.DOMUtils.$('#website-selector');
        if (websiteSelector) {
            websiteSelector.addEventListener('change', (event) => {
                this.handleWebsiteChange(event.target.value);
            });
        }
        
        // 日期范围选择器
        const dateRangeSelector = Utils.DOMUtils.$('#date-range-selector');
        if (dateRangeSelector) {
            dateRangeSelector.addEventListener('change', (event) => {
                this.handleDateRangeChange(event.target.value);
            });
        }
        
        // 自动刷新开关
        const autoRefreshToggle = Utils.DOMUtils.$('#auto-refresh-toggle');
        if (autoRefreshToggle) {
            autoRefreshToggle.addEventListener('change', (event) => {
                this.toggleAutoRefresh(event.target.checked);
            });
        }
        
        // 手动刷新按钮
        const refreshBtn = Utils.DOMUtils.$('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.refreshData();
            });
        }
        
        // 导出数据按钮
        const exportBtn = Utils.DOMUtils.$('#export-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportData();
            });
        }
        
        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.stopAutoRefresh();
            } else if (this.isAutoRefreshEnabled) {
                this.startAutoRefresh();
            }
        });
    }
    
    /**
     * 初始化网站选择器
     */
    async initWebsiteSelector() {
        try {
            const response = await Utils.http.get('/api/websites');
            
            if (response.success && response.data) {
                this.populateWebsiteSelector(response.data);
                
                // 设置默认选中的网站
                if (response.data.length > 0) {
                    this.currentWebsiteId = response.data[0].id;
                    const selector = Utils.DOMUtils.$('#website-selector');
                    if (selector) {
                        selector.value = this.currentWebsiteId;
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load websites:', error);
            Utils.MessageUtils.showError('Failed to load websites');
        }
    }
    
    /**
     * 填充网站选择器
     * @param {Array} websites - 网站列表
     */
    populateWebsiteSelector(websites) {
        const selector = Utils.DOMUtils.$('#website-selector');
        if (!selector) return;
        
        // 清空现有选项
        selector.innerHTML = '';
        
        // 添加默认选项
        if (websites.length === 0) {
            const option = Utils.DOMUtils.createElement('option', {
                value: '',
                disabled: true,
                selected: true
            }, 'No websites found');
            selector.appendChild(option);
            return;
        }
        
        // 添加网站选项
        websites.forEach(website => {
            const option = Utils.DOMUtils.createElement('option', {
                value: website.id
            }, `${website.name} (${website.domain})`);
            selector.appendChild(option);
        });
    }
    
    /**
     * 初始化日期范围选择器
     */
    initDateRangeSelector() {
        const selector = Utils.DOMUtils.$('#date-range-selector');
        if (!selector) return;
        
        // 设置默认值
        selector.value = this.currentDateRange;
    }
    
    /**
     * 初始化图表
     */
    initCharts() {
        this.initVisitTrendChart();
        this.initTrafficSourcesChart();
    }
    
    /**
     * 初始化访问趋势图
     */
    initVisitTrendChart() {
        const canvas = Utils.DOMUtils.$('#visit-trend-chart');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        
        this.charts.visitTrend = new Chart(ctx, {
            ...DASHBOARD_CONFIG.charts.visitTrend,
            data: {
                labels: [],
                datasets: [{
                    label: 'Page Views',
                    data: [],
                    borderColor: DASHBOARD_CONFIG.colors.primary,
                    backgroundColor: DASHBOARD_CONFIG.colors.primary + '20',
                    fill: true,
                    tension: 0.4
                }, {
                    label: 'Unique Visitors',
                    data: [],
                    borderColor: DASHBOARD_CONFIG.colors.success,
                    backgroundColor: DASHBOARD_CONFIG.colors.success + '20',
                    fill: true,
                    tension: 0.4
                }]
            }
        });
    }
    
    /**
     * 初始化流量来源图
     */
    initTrafficSourcesChart() {
        const canvas = Utils.DOMUtils.$('#traffic-sources-chart');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        
        this.charts.trafficSources = new Chart(ctx, {
            ...DASHBOARD_CONFIG.charts.trafficSources,
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        DASHBOARD_CONFIG.colors.primary,
                        DASHBOARD_CONFIG.colors.success,
                        DASHBOARD_CONFIG.colors.warning,
                        DASHBOARD_CONFIG.colors.danger,
                        DASHBOARD_CONFIG.colors.info
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            }
        });
    }
    
    /**
     * 加载初始数据
     */
    async loadInitialData() {
        if (!this.currentWebsiteId) {
            this.showEmptyState();
            return;
        }
        
        // 防止并发加载
        if (this.loadingPromise) {
            return this.loadingPromise;
        }
        
        this.showLoadingState();
        
        this.loadingPromise = Promise.all([
            this.loadQuickStats(),
            this.loadVisitTrendData(),
            this.loadTrafficSourcesData(),
            this.loadTopPagesData(),
            this.loadBrowserStatsData(),
            this.loadRealTimeData()
        ]).then(() => {
            this.hideLoadingState();
        }).catch(error => {
            console.error('Failed to load initial data:', error);
            this.hideLoadingState();
            Utils.MessageUtils.showError('Failed to load dashboard data');
        }).finally(() => {
            this.loadingPromise = null;
        });
        
        return this.loadingPromise;
    }
    
    /**
     * 加载快速统计数据
     */
    async loadQuickStats() {
        try {
            const response = await Utils.http.get(`/api/analytics/quick-stats`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange
            });
            
            if (response.success && response.data) {
                this.updateQuickStats(response.data);
            }
        } catch (error) {
            console.error('Failed to load quick stats:', error);
        }
    }
    
    /**
     * 更新快速统计卡片
     * @param {Object} stats - 统计数据
     */
    updateQuickStats(stats) {
        const elements = {
            pageViews: Utils.DOMUtils.$('#stat-page-views'),
            uniqueVisitors: Utils.DOMUtils.$('#stat-unique-visitors'),
            bounceRate: Utils.DOMUtils.$('#stat-bounce-rate'),
            avgSessionDuration: Utils.DOMUtils.$('#stat-avg-session')
        };
        
        if (elements.pageViews) {
            elements.pageViews.textContent = Utils.NumberUtils.formatNumber(stats.page_views || 0);
        }
        
        if (elements.uniqueVisitors) {
            elements.uniqueVisitors.textContent = Utils.NumberUtils.formatNumber(stats.unique_visitors || 0);
        }
        
        if (elements.bounceRate) {
            elements.bounceRate.textContent = Utils.NumberUtils.formatPercentage(stats.bounce_rate || 0);
        }
        
        if (elements.avgSessionDuration) {
            elements.avgSessionDuration.textContent = Utils.NumberUtils.formatDuration(stats.avg_session_duration || 0);
        }
        
        // 更新变化指示器
        this.updateChangeIndicators(stats.changes || {});
    }
    
    /**
     * 更新变化指示器
     * @param {Object} changes - 变化数据
     */
    updateChangeIndicators(changes) {
        const indicators = {
            pageViews: Utils.DOMUtils.$('#change-page-views'),
            uniqueVisitors: Utils.DOMUtils.$('#change-unique-visitors'),
            bounceRate: Utils.DOMUtils.$('#change-bounce-rate'),
            avgSessionDuration: Utils.DOMUtils.$('#change-avg-session')
        };
        
        Object.keys(indicators).forEach(key => {
            const indicator = indicators[key];
            if (!indicator || !changes[key]) return;
            
            const change = changes[key];
            const isPositive = change > 0;
            const isNegative = change < 0;
            
            // 对于跳出率，正变化是坏的
            const isGood = key === 'bounceRate' ? isNegative : isPositive;
            
            indicator.className = `change-indicator ${isGood ? 'positive' : isNegative ? 'negative' : 'neutral'}`;
            indicator.innerHTML = `
                <i class="fas fa-${isPositive ? 'arrow-up' : isNegative ? 'arrow-down' : 'minus'}"></i>
                ${Math.abs(change).toFixed(1)}%
            `;
        });
    }
    
    /**
     * 加载访问趋势数据
     */
    async loadVisitTrendData() {
        try {
            const response = await Utils.http.get(`/api/analytics/visit-trend`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange
            });
            
            if (response.success && response.data) {
                this.updateVisitTrendChart(response.data);
            }
        } catch (error) {
            console.error('Failed to load visit trend data:', error);
        }
    }
    
    /**
     * 更新访问趋势图
     * @param {Object} data - 趋势数据
     */
    updateVisitTrendChart(data) {
        if (!this.charts.visitTrend || !data.labels || !data.datasets) return;
        
        this.charts.visitTrend.data.labels = data.labels;
        this.charts.visitTrend.data.datasets[0].data = data.datasets.page_views || [];
        this.charts.visitTrend.data.datasets[1].data = data.datasets.unique_visitors || [];
        
        this.charts.visitTrend.update('none');
    }
    
    /**
     * 加载流量来源数据
     */
    async loadTrafficSourcesData() {
        try {
            const response = await Utils.http.get(`/api/analytics/traffic-sources`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange
            });
            
            if (response.success && response.data) {
                this.updateTrafficSourcesChart(response.data);
            }
        } catch (error) {
            console.error('Failed to load traffic sources data:', error);
        }
    }
    
    /**
     * 更新流量来源图
     * @param {Object} data - 来源数据
     */
    updateTrafficSourcesChart(data) {
        if (!this.charts.trafficSources || !data.labels || !data.values) return;
        
        this.charts.trafficSources.data.labels = data.labels;
        this.charts.trafficSources.data.datasets[0].data = data.values;
        
        this.charts.trafficSources.update('none');
    }
    
    /**
     * 加载热门页面数据
     */
    async loadTopPagesData() {
        try {
            const response = await Utils.http.get(`/api/analytics/top-pages`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                limit: 10
            });
            
            if (response.success && response.data) {
                this.updateTopPagesTable(response.data);
            }
        } catch (error) {
            console.error('Failed to load top pages data:', error);
        }
    }
    
    /**
     * 更新热门页面表格
     * @param {Array} pages - 页面数据
     */
    updateTopPagesTable(pages) {
        const tbody = Utils.DOMUtils.$('#top-pages-table tbody');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        if (!pages || pages.length === 0) {
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = '<td colspan="3" class="text-center text-muted">No data available</td>';
            tbody.appendChild(row);
            return;
        }
        
        pages.forEach((page, index) => {
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = `
                <td>
                    <div class="page-info">
                        <div class="page-title">${Utils.DOMUtils.escapeHtml(page.title || page.path)}</div>
                        <div class="page-path text-muted small">${Utils.DOMUtils.escapeHtml(page.path)}</div>
                    </div>
                </td>
                <td class="text-end">${Utils.NumberUtils.formatNumber(page.views)}</td>
                <td class="text-end">${Utils.NumberUtils.formatNumber(page.unique_views)}</td>
            `;
            tbody.appendChild(row);
        });
    }
    
    /**
     * 加载浏览器统计数据
     */
    async loadBrowserStatsData() {
        try {
            const response = await Utils.http.get(`/api/analytics/browser-stats`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                limit: 10
            });
            
            if (response.success && response.data) {
                this.updateBrowserStatsTable(response.data);
            }
        } catch (error) {
            console.error('Failed to load browser stats data:', error);
        }
    }
    
    /**
     * 更新浏览器统计表格
     * @param {Array} browsers - 浏览器数据
     */
    updateBrowserStatsTable(browsers) {
        const tbody = Utils.DOMUtils.$('#browser-stats-table tbody');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        if (!browsers || browsers.length === 0) {
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = '<td colspan="3" class="text-center text-muted">No data available</td>';
            tbody.appendChild(row);
            return;
        }
        
        const total = browsers.reduce((sum, browser) => sum + browser.count, 0);
        
        browsers.forEach(browser => {
            const percentage = total > 0 ? (browser.count / total * 100) : 0;
            
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = `
                <td>
                    <div class="browser-info">
                        <i class="fab fa-${this.getBrowserIcon(browser.name)} me-2"></i>
                        ${Utils.DOMUtils.escapeHtml(browser.name)}
                    </div>
                </td>
                <td class="text-end">${Utils.NumberUtils.formatNumber(browser.count)}</td>
                <td class="text-end">${percentage.toFixed(1)}%</td>
            `;
            tbody.appendChild(row);
        });
    }
    
    /**
     * 获取浏览器图标
     * @param {string} browserName - 浏览器名称
     * @returns {string} 图标类名
     */
    getBrowserIcon(browserName) {
        const name = browserName.toLowerCase();
        
        if (name.includes('chrome')) return 'chrome';
        if (name.includes('firefox')) return 'firefox';
        if (name.includes('safari')) return 'safari';
        if (name.includes('edge')) return 'edge';
        if (name.includes('opera')) return 'opera';
        if (name.includes('internet explorer') || name.includes('ie')) return 'internet-explorer';
        
        return 'globe'; // 默认图标
    }
    
    /**
     * 加载实时数据
     */
    async loadRealTimeData() {
        try {
            const response = await Utils.http.get(`/api/analytics/realtime`, {
                website_id: this.currentWebsiteId
            });
            
            if (response.success && response.data) {
                this.updateRealTimeIndicator(response.data);
            }
        } catch (error) {
            console.error('Failed to load real-time data:', error);
        }
    }
    
    /**
     * 更新实时指示器
     * @param {Object} data - 实时数据
     */
    updateRealTimeIndicator(data) {
        const indicator = Utils.DOMUtils.$('#realtime-visitors');
        if (!indicator) return;
        
        const count = data.active_visitors || 0;
        indicator.textContent = count;
        
        // 更新指示器状态
        const dot = Utils.DOMUtils.$('.realtime-dot');
        if (dot) {
            dot.className = `realtime-dot ${count > 0 ? 'active' : 'inactive'}`;
        }
    }
    
    /**
     * 处理网站变化
     * @param {string} websiteId - 网站ID
     */
    handleWebsiteChange(websiteId) {
        if (websiteId === this.currentWebsiteId) return;
        
        this.currentWebsiteId = websiteId;
        this.refreshData();
    }
    
    /**
     * 处理日期范围变化
     * @param {string} dateRange - 日期范围
     */
    handleDateRangeChange(dateRange) {
        if (dateRange === this.currentDateRange) return;
        
        this.currentDateRange = dateRange;
        this.refreshData();
    }
    
    /**
     * 刷新数据
     */
    async refreshData() {
        // 防止并发刷新
        if (this.refreshPromise) {
            return this.refreshPromise;
        }
        
        this.showRefreshingState();
        
        this.refreshPromise = this.loadInitialData()
            .then(() => {
                Utils.MessageUtils.showSuccess('Data refreshed successfully');
            })
            .catch(error => {
                console.error('Failed to refresh data:', error);
                Utils.MessageUtils.showError('Failed to refresh data');
            })
            .finally(() => {
                this.hideRefreshingState();
                this.refreshPromise = null;
            });
        
        return this.refreshPromise;
    }
    
    /**
     * 切换自动刷新
     * @param {boolean} enabled - 是否启用
     */
    toggleAutoRefresh(enabled) {
        this.isAutoRefreshEnabled = enabled;
        
        if (enabled) {
            this.startAutoRefresh();
        } else {
            this.stopAutoRefresh();
        }
        
        // 保存设置
        Utils.StorageUtils.set('dashboard_auto_refresh', enabled);
    }
    
    /**
     * 启动自动刷新
     */
    startAutoRefresh() {
        this.stopAutoRefresh();
        
        if (!this.isAutoRefreshEnabled) return;
        
        this.refreshTimer = setInterval(() => {
            if (!document.hidden && this.isAutoRefreshEnabled) {
                this.loadRealTimeData();
            }
        }, DASHBOARD_CONFIG.refreshInterval);
    }
    
    /**
     * 停止自动刷新
     */
    stopAutoRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }
    
    /**
     * 导出数据
     */
    async exportData() {
        if (!this.currentWebsiteId) {
            Utils.MessageUtils.showWarning('Please select a website first');
            return;
        }
        
        try {
            const response = await Utils.http.get(`/api/analytics/export`, {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                format: 'csv'
            });
            
            if (response.success && response.data) {
                // 创建下载链接
                const blob = new Blob([response.data], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `analytics-${this.currentWebsiteId}-${this.currentDateRange}-${new Date().toISOString().split('T')[0]}.csv`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
                
                Utils.MessageUtils.showSuccess('Data exported successfully');
            }
        } catch (error) {
            console.error('Failed to export data:', error);
            Utils.MessageUtils.showError('Failed to export data');
        }
    }
    
    /**
     * 显示加载状态
     */
    showLoadingState() {
        const loadingElements = Utils.DOMUtils.$$('.loading-placeholder');
        loadingElements.forEach(element => {
            Utils.DOMUtils.show(element);
        });
        
        const contentElements = Utils.DOMUtils.$$('.dashboard-content');
        contentElements.forEach(element => {
            element.style.opacity = '0.5';
        });
    }
    
    /**
     * 隐藏加载状态
     */
    hideLoadingState() {
        const loadingElements = Utils.DOMUtils.$$('.loading-placeholder');
        loadingElements.forEach(element => {
            Utils.DOMUtils.hide(element);
        });
        
        const contentElements = Utils.DOMUtils.$$('.dashboard-content');
        contentElements.forEach(element => {
            element.style.opacity = '1';
        });
    }
    
    /**
     * 显示刷新状态
     */
    showRefreshingState() {
        const refreshBtn = Utils.DOMUtils.$('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.disabled = true;
            refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        }
    }
    
    /**
     * 隐藏刷新状态
     */
    hideRefreshingState() {
        const refreshBtn = Utils.DOMUtils.$('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.disabled = false;
            refreshBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        }
    }
    
    /**
     * 显示空状态
     */
    showEmptyState() {
        const emptyState = Utils.DOMUtils.$('.empty-state');
        if (emptyState) {
            Utils.DOMUtils.show(emptyState);
        }
        
        const dashboardContent = Utils.DOMUtils.$('.dashboard-content');
        if (dashboardContent) {
            Utils.DOMUtils.hide(dashboardContent);
        }
    }
    
    /**
     * 隐藏空状态
     */
    hideEmptyState() {
        const emptyState = Utils.DOMUtils.$('.empty-state');
        if (emptyState) {
            Utils.DOMUtils.hide(emptyState);
        }
        
        const dashboardContent = Utils.DOMUtils.$('.dashboard-content');
        if (dashboardContent) {
            Utils.DOMUtils.show(dashboardContent);
        }
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        this.stopAutoRefresh();
        
        // 销毁图表
        Object.values(this.charts).forEach(chart => {
            if (chart && typeof chart.destroy === 'function') {
                chart.destroy();
            }
        });
        this.charts = {};
        
        // 移除visibility change监听器
        if (this.handleVisibilityChange) {
            document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        }
        
        // 清空数据缓存
        this.currentWebsiteId = null;
        this.refreshTimer = null;
        this.lastRefreshTime = null;
        
        // 取消未完成的请求
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
        
        console.log('DashboardManager cleaned up');
    }
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.dashboardManager = new DashboardManager();
    });
} else {
    window.dashboardManager = new DashboardManager();
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
    if (window.dashboardManager) {
        window.dashboardManager.cleanup();
    }
});