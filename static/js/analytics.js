/**
 * 分析页面JavaScript逻辑
 * 处理详细的数据分析、图表展示、筛选等功能
 */

// 分析配置
const ANALYTICS_CONFIG = {
    // 自动刷新间隔（毫秒）
    refreshInterval: 60000,
    
    // 分页配置
    pagination: {
        defaultPageSize: 20,
        pageSizes: [10, 20, 50, 100]
    },
    
    // 图表配置
    charts: {
        // 页面浏览量趋势
        pageViewsTrend: {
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
                        text: 'Views'
                    },
                    beginAtZero: true
                }
            }
        },
        
        // 地理分布
        geographicDistribution: {
            type: 'bar',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Country'
                    }
                },
                y: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Visitors'
                    },
                    beginAtZero: true
                }
            }
        },
        
        // 设备类型分布
        deviceDistribution: {
            type: 'doughnut',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'right'
                }
            }
        }
    },
    
    // 筛选选项
    filters: {
        dateRanges: {
            '1d': 'Last 24 hours',
            '7d': 'Last 7 days',
            '30d': 'Last 30 days',
            '90d': 'Last 90 days',
            'custom': 'Custom range'
        },
        
        metrics: {
            'page_views': 'Page Views',
            'unique_visitors': 'Unique Visitors',
            'sessions': 'Sessions',
            'bounce_rate': 'Bounce Rate',
            'avg_session_duration': 'Avg Session Duration'
        }
    }
};

/**
 * 分析管理器类
 */
class AnalyticsManager {
    constructor() {
        this.charts = {};
        this.refreshTimer = null;
        this.currentWebsiteId = null;
        this.currentDateRange = '30d';
        this.currentMetric = 'page_views';
        this.currentPage = 1;
        this.currentPageSize = ANALYTICS_CONFIG.pagination.defaultPageSize;
        this.filters = {
            country: '',
            device: '',
            browser: '',
            os: '',
            referrer: ''
        };
        this.isLoading = false;
        
        this.init();
    }
    
    /**
     * 初始化分析管理器
     */
    init() {
        this.bindEvents();
        this.initWebsiteSelector();
        this.initDateRangeSelector();
        this.initMetricSelector();
        this.initFilters();
        this.initCharts();
        this.loadInitialData();
        this.startAutoRefresh();
        
        console.log('AnalyticsManager initialized');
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
        
        // 自定义日期范围
        const customDateStart = Utils.DOMUtils.$('#custom-date-start');
        const customDateEnd = Utils.DOMUtils.$('#custom-date-end');
        if (customDateStart && customDateEnd) {
            [customDateStart, customDateEnd].forEach(input => {
                input.addEventListener('change', () => {
                    this.handleCustomDateRangeChange();
                });
            });
        }
        
        // 指标选择器
        const metricSelector = Utils.DOMUtils.$('#metric-selector');
        if (metricSelector) {
            metricSelector.addEventListener('change', (event) => {
                this.handleMetricChange(event.target.value);
            });
        }
        
        // 筛选器
        const filterInputs = Utils.DOMUtils.$$('.filter-input');
        filterInputs.forEach(input => {
            input.addEventListener('change', () => {
                this.handleFilterChange();
            });
        });
        
        // 清除筛选器按钮
        const clearFiltersBtn = Utils.DOMUtils.$('#clear-filters-btn');
        if (clearFiltersBtn) {
            clearFiltersBtn.addEventListener('click', () => {
                this.clearFilters();
            });
        }
        
        // 刷新按钮
        const refreshBtn = Utils.DOMUtils.$('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.refreshData();
            });
        }
        
        // 导出按钮
        const exportBtn = Utils.DOMUtils.$('#export-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportData();
            });
        }
        
        // 分页
        this.bindPaginationEvents();
        
        // 表格排序
        this.bindTableSortEvents();
    }
    
    /**
     * 绑定分页事件
     */
    bindPaginationEvents() {
        // 页面大小选择器
        const pageSizeSelector = Utils.DOMUtils.$('#page-size-selector');
        if (pageSizeSelector) {
            pageSizeSelector.addEventListener('change', (event) => {
                this.handlePageSizeChange(parseInt(event.target.value));
            });
        }
        
        // 分页按钮（使用事件委托）
        const paginationContainer = Utils.DOMUtils.$('.pagination-container');
        if (paginationContainer) {
            paginationContainer.addEventListener('click', (event) => {
                const target = event.target;
                
                if (target.classList.contains('page-link')) {
                    event.preventDefault();
                    const page = parseInt(target.getAttribute('data-page'));
                    if (!isNaN(page)) {
                        this.handlePageChange(page);
                    }
                }
            });
        }
    }
    
    /**
     * 绑定表格排序事件
     */
    bindTableSortEvents() {
        const sortableHeaders = Utils.DOMUtils.$$('.sortable');
        sortableHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const column = header.getAttribute('data-column');
                this.handleSort(column);
            });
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
        
        selector.innerHTML = '';
        
        if (websites.length === 0) {
            const option = Utils.DOMUtils.createElement('option', {
                value: '',
                disabled: true,
                selected: true
            }, 'No websites found');
            selector.appendChild(option);
            return;
        }
        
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
        
        selector.innerHTML = '';
        
        Object.entries(ANALYTICS_CONFIG.filters.dateRanges).forEach(([value, label]) => {
            const option = Utils.DOMUtils.createElement('option', {
                value: value
            }, label);
            selector.appendChild(option);
        });
        
        selector.value = this.currentDateRange;
    }
    
    /**
     * 初始化指标选择器
     */
    initMetricSelector() {
        const selector = Utils.DOMUtils.$('#metric-selector');
        if (!selector) return;
        
        selector.innerHTML = '';
        
        Object.entries(ANALYTICS_CONFIG.filters.metrics).forEach(([value, label]) => {
            const option = Utils.DOMUtils.createElement('option', {
                value: value
            }, label);
            selector.appendChild(option);
        });
        
        selector.value = this.currentMetric;
    }
    
    /**
     * 初始化筛选器
     */
    initFilters() {
        // 初始化页面大小选择器
        const pageSizeSelector = Utils.DOMUtils.$('#page-size-selector');
        if (pageSizeSelector) {
            pageSizeSelector.innerHTML = '';
            
            ANALYTICS_CONFIG.pagination.pageSizes.forEach(size => {
                const option = Utils.DOMUtils.createElement('option', {
                    value: size
                }, `${size} per page`);
                pageSizeSelector.appendChild(option);
            });
            
            pageSizeSelector.value = this.currentPageSize;
        }
    }
    
    /**
     * 初始化图表
     */
    initCharts() {
        this.initPageViewsTrendChart();
        this.initGeographicDistributionChart();
        this.initDeviceDistributionChart();
    }
    
    /**
     * 初始化页面浏览量趋势图
     */
    initPageViewsTrendChart() {
        const canvas = Utils.DOMUtils.$('#page-views-trend-chart');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        
        this.charts.pageViewsTrend = new Chart(ctx, {
            ...ANALYTICS_CONFIG.charts.pageViewsTrend,
            data: {
                labels: [],
                datasets: [{
                    label: 'Page Views',
                    data: [],
                    borderColor: '#007bff',
                    backgroundColor: '#007bff20',
                    fill: true,
                    tension: 0.4
                }]
            }
        });
    }
    
    /**
     * 初始化地理分布图
     */
    initGeographicDistributionChart() {
        const canvas = Utils.DOMUtils.$('#geographic-distribution-chart');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        
        this.charts.geographicDistribution = new Chart(ctx, {
            ...ANALYTICS_CONFIG.charts.geographicDistribution,
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: '#007bff',
                    borderColor: '#0056b3',
                    borderWidth: 1
                }]
            }
        });
    }
    
    /**
     * 初始化设备分布图
     */
    initDeviceDistributionChart() {
        const canvas = Utils.DOMUtils.$('#device-distribution-chart');
        if (!canvas) return;
        
        const ctx = canvas.getContext('2d');
        
        this.charts.deviceDistribution = new Chart(ctx, {
            ...ANALYTICS_CONFIG.charts.deviceDistribution,
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: ['#007bff', '#28a745', '#ffc107', '#dc3545', '#17a2b8'],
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
        
        this.showLoadingState();
        
        try {
            await Promise.all([
                this.loadPageViewsTrendData(),
                this.loadGeographicData(),
                this.loadDeviceData(),
                this.loadDetailedAnalyticsData()
            ]);
            
            this.hideLoadingState();
        } catch (error) {
            console.error('Failed to load initial data:', error);
            this.hideLoadingState();
            Utils.MessageUtils.showError('Failed to load analytics data');
        }
    }
    
    /**
     * 加载页面浏览量趋势数据
     */
    async loadPageViewsTrendData() {
        try {
            const response = await Utils.http.get('/api/analytics/page-views-trend', {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                metric: this.currentMetric
            });
            
            if (response.success && response.data) {
                this.updatePageViewsTrendChart(response.data);
            }
        } catch (error) {
            console.error('Failed to load page views trend data:', error);
        }
    }
    
    /**
     * 更新页面浏览量趋势图
     * @param {Object} data - 趋势数据
     */
    updatePageViewsTrendChart(data) {
        if (!this.charts.pageViewsTrend || !data || !data.labels || !data.values) return;
        
        // 安全检查datasets存在
        if (!this.charts.pageViewsTrend.data.datasets || 
            !this.charts.pageViewsTrend.data.datasets[0]) {
            this.charts.pageViewsTrend.data.datasets = [{
                label: ANALYTICS_CONFIG.filters.metrics[this.currentMetric],
                data: [],
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)'
            }];
        }
        
        this.charts.pageViewsTrend.data.labels = data.labels;
        this.charts.pageViewsTrend.data.datasets[0].data = data.values;
        this.charts.pageViewsTrend.data.datasets[0].label = ANALYTICS_CONFIG.filters.metrics[this.currentMetric];
        
        this.charts.pageViewsTrend.update('none');
    }
    
    /**
     * 加载地理数据
     */
    async loadGeographicData() {
        try {
            const response = await Utils.http.get('/api/analytics/geographic', {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                limit: 10
            });
            
            if (response.success && response.data) {
                this.updateGeographicDistributionChart(response.data);
            }
        } catch (error) {
            console.error('Failed to load geographic data:', error);
        }
    }
    
    /**
     * 更新地理分布图
     * @param {Object} data - 地理数据
     */
    updateGeographicDistributionChart(data) {
        if (!this.charts.geographicDistribution || !data.labels || !data.values) return;
        
        this.charts.geographicDistribution.data.labels = data.labels;
        this.charts.geographicDistribution.data.datasets[0].data = data.values;
        
        this.charts.geographicDistribution.update('none');
    }
    
    /**
     * 加载设备数据
     */
    async loadDeviceData() {
        try {
            const response = await Utils.http.get('/api/analytics/devices', {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange
            });
            
            if (response.success && response.data) {
                this.updateDeviceDistributionChart(response.data);
            }
        } catch (error) {
            console.error('Failed to load device data:', error);
        }
    }
    
    /**
     * 更新设备分布图
     * @param {Object} data - 设备数据
     */
    updateDeviceDistributionChart(data) {
        if (!this.charts.deviceDistribution || !data.labels || !data.values) return;
        
        this.charts.deviceDistribution.data.labels = data.labels;
        this.charts.deviceDistribution.data.datasets[0].data = data.values;
        
        this.charts.deviceDistribution.update('none');
    }
    
    /**
     * 加载详细分析数据
     */
    async loadDetailedAnalyticsData() {
        try {
            const params = {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                page: this.currentPage,
                page_size: this.currentPageSize,
                ...this.filters
            };
            
            const response = await Utils.http.get('/api/analytics/detailed', params);
            
            if (response.success && response.data) {
                this.updateDetailedAnalyticsTable(response.data.items);
                this.updatePagination(response.data.pagination);
            }
        } catch (error) {
            console.error('Failed to load detailed analytics data:', error);
        }
    }
    
    /**
     * 更新详细分析表格
     * @param {Array} items - 数据项
     */
    updateDetailedAnalyticsTable(items) {
        const tbody = Utils.DOMUtils.$('#analytics-table tbody');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        if (!items || items.length === 0) {
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = '<td colspan="8" class="text-center text-muted">No data available</td>';
            tbody.appendChild(row);
            return;
        }
        
        items.forEach(item => {
            const row = Utils.DOMUtils.createElement('tr');
            row.innerHTML = `
                <td>${Utils.DOMUtils.escapeHtml(item.page_title || item.page_path)}</td>
                <td><small class="text-muted">${Utils.DOMUtils.escapeHtml(item.page_path)}</small></td>
                <td class="text-end">${Utils.NumberUtils.formatNumber(item.page_views)}</td>
                <td class="text-end">${Utils.NumberUtils.formatNumber(item.unique_visitors)}</td>
                <td class="text-end">${Utils.NumberUtils.formatDuration(item.avg_time_on_page)}</td>
                <td class="text-end">${Utils.NumberUtils.formatPercentage(item.bounce_rate)}</td>
                <td>${Utils.DOMUtils.escapeHtml(item.country || 'Unknown')}</td>
                <td>${Utils.DOMUtils.escapeHtml(item.device_type || 'Unknown')}</td>
            `;
            tbody.appendChild(row);
        });
    }
    
    /**
     * 更新分页
     * @param {Object} pagination - 分页信息
     */
    updatePagination(pagination) {
        const container = Utils.DOMUtils.$('.pagination-container');
        if (!container || !pagination) return;
        
        const { current_page, total_pages, total_items } = pagination;
        
        // 更新分页信息
        const info = container.querySelector('.pagination-info');
        if (info) {
            const start = (current_page - 1) * this.currentPageSize + 1;
            const end = Math.min(current_page * this.currentPageSize, total_items);
            info.textContent = `Showing ${start}-${end} of ${total_items} results`;
        }
        
        // 更新分页按钮
        const nav = container.querySelector('.pagination');
        if (nav) {
            nav.innerHTML = this.generatePaginationHTML(current_page, total_pages);
        }
    }
    
    /**
     * 生成分页HTML
     * @param {number} currentPage - 当前页
     * @param {number} totalPages - 总页数
     * @returns {string} HTML字符串
     */
    generatePaginationHTML(currentPage, totalPages) {
        if (totalPages <= 1) return '';
        
        let html = '';
        
        // 上一页
        html += `
            <li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
                <a class="page-link" href="#" data-page="${currentPage - 1}">&laquo;</a>
            </li>
        `;
        
        // 页码
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, currentPage + 2);
        
        if (startPage > 1) {
            html += '<li class="page-item"><a class="page-link" href="#" data-page="1">1</a></li>';
            if (startPage > 2) {
                html += '<li class="page-item disabled"><span class="page-link">...</span></li>';
            }
        }
        
        for (let i = startPage; i <= endPage; i++) {
            html += `
                <li class="page-item ${i === currentPage ? 'active' : ''}">
                    <a class="page-link" href="#" data-page="${i}">${i}</a>
                </li>
            `;
        }
        
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                html += '<li class="page-item disabled"><span class="page-link">...</span></li>';
            }
            html += `<li class="page-item"><a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a></li>`;
        }
        
        // 下一页
        html += `
            <li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
                <a class="page-link" href="#" data-page="${currentPage + 1}">&raquo;</a>
            </li>
        `;
        
        return html;
    }
    
    /**
     * 处理网站变化
     * @param {string} websiteId - 网站ID
     */
    handleWebsiteChange(websiteId) {
        if (websiteId === this.currentWebsiteId) return;
        
        this.currentWebsiteId = websiteId;
        this.currentPage = 1;
        this.refreshData();
    }
    
    /**
     * 处理日期范围变化
     * @param {string} dateRange - 日期范围
     */
    handleDateRangeChange(dateRange) {
        if (dateRange === this.currentDateRange) return;
        
        this.currentDateRange = dateRange;
        this.currentPage = 1;
        
        // 显示/隐藏自定义日期选择器
        const customDateContainer = Utils.DOMUtils.$('#custom-date-container');
        if (customDateContainer) {
            if (dateRange === 'custom') {
                Utils.DOMUtils.show(customDateContainer);
            } else {
                Utils.DOMUtils.hide(customDateContainer);
                this.refreshData();
            }
        } else {
            this.refreshData();
        }
    }
    
    /**
     * 处理自定义日期范围变化
     */
    handleCustomDateRangeChange() {
        const startInput = Utils.DOMUtils.$('#custom-date-start');
        const endInput = Utils.DOMUtils.$('#custom-date-end');
        
        if (!startInput || !endInput || !startInput.value || !endInput.value) {
            return;
        }
        
        this.currentPage = 1;
        this.refreshData();
    }
    
    /**
     * 处理指标变化
     * @param {string} metric - 指标
     */
    handleMetricChange(metric) {
        if (metric === this.currentMetric) return;
        
        this.currentMetric = metric;
        this.loadPageViewsTrendData();
    }
    
    /**
     * 处理筛选器变化
     */
    handleFilterChange() {
        const filterInputs = Utils.DOMUtils.$$('.filter-input');
        
        filterInputs.forEach(input => {
            const filterName = input.getAttribute('data-filter');
            if (filterName) {
                this.filters[filterName] = input.value;
            }
        });
        
        this.currentPage = 1;
        this.loadDetailedAnalyticsData();
    }
    
    /**
     * 清除筛选器
     */
    clearFilters() {
        // 重置筛选器值
        Object.keys(this.filters).forEach(key => {
            this.filters[key] = '';
        });
        
        // 清除输入框
        const filterInputs = Utils.DOMUtils.$$('.filter-input');
        filterInputs.forEach(input => {
            input.value = '';
        });
        
        this.currentPage = 1;
        this.loadDetailedAnalyticsData();
    }
    
    /**
     * 处理页面变化
     * @param {number} page - 页码
     */
    handlePageChange(page) {
        if (page === this.currentPage) return;
        
        this.currentPage = page;
        this.loadDetailedAnalyticsData();
    }
    
    /**
     * 处理页面大小变化
     * @param {number} pageSize - 页面大小
     */
    handlePageSizeChange(pageSize) {
        if (pageSize === this.currentPageSize) return;
        
        this.currentPageSize = pageSize;
        this.currentPage = 1;
        this.loadDetailedAnalyticsData();
    }
    
    /**
     * 处理排序
     * @param {string} column - 列名
     */
    handleSort(column) {
        // 实现排序逻辑
        console.log('Sort by:', column);
        // 这里可以添加排序参数到API请求中
    }
    
    /**
     * 刷新数据
     */
    async refreshData() {
        if (this.isLoading) return;
        
        this.isLoading = true;
        this.showRefreshingState();
        
        try {
            await this.loadInitialData();
            Utils.MessageUtils.showSuccess('Data refreshed successfully');
        } catch (error) {
            console.error('Failed to refresh data:', error);
            Utils.MessageUtils.showError('Failed to refresh data');
        } finally {
            this.isLoading = false;
            this.hideRefreshingState();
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
            const params = {
                website_id: this.currentWebsiteId,
                date_range: this.currentDateRange,
                format: 'csv',
                ...this.filters
            };
            
            const response = await Utils.http.get('/api/analytics/export', params);
            
            if (response.success && response.data) {
                const blob = new Blob([response.data], { type: 'text/csv' });
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `detailed-analytics-${this.currentWebsiteId}-${this.currentDateRange}-${new Date().toISOString().split('T')[0]}.csv`;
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
     * 启动自动刷新
     */
    startAutoRefresh() {
        this.stopAutoRefresh();
        
        this.refreshTimer = setInterval(() => {
            if (!document.hidden) {
                this.loadDetailedAnalyticsData();
            }
        }, ANALYTICS_CONFIG.refreshInterval);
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
     * 显示加载状态
     */
    showLoadingState() {
        const loadingElements = Utils.DOMUtils.$$('.loading-placeholder');
        loadingElements.forEach(element => {
            Utils.DOMUtils.show(element);
        });
        
        const contentElements = Utils.DOMUtils.$$('.analytics-content');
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
        
        const contentElements = Utils.DOMUtils.$$('.analytics-content');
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
        
        const analyticsContent = Utils.DOMUtils.$('.analytics-content');
        if (analyticsContent) {
            Utils.DOMUtils.hide(analyticsContent);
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
        
        // 移除所有事件监听器
        if (this.boundHandlers) {
            Object.entries(this.boundHandlers).forEach(([event, handler]) => {
                document.removeEventListener(event, handler);
                window.removeEventListener(event, handler);
            });
            this.boundHandlers = {};
        }
        
        // 清空数据缓存
        this.currentData = null;
        this.websiteData = null;
        
        // 取消所有未完成的请求
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
        
        console.log('AnalyticsManager cleaned up');
    }
}

// 页面加载完成后初始化 (防止重复初始化)
if (!window.analyticsManager) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            if (!window.analyticsManager) {
                window.analyticsManager = new AnalyticsManager();
            }
        });
    } else {
        window.analyticsManager = new AnalyticsManager();
    }
}

// 页面卸载时清理 (使用命名函数避免重复添加)
if (!window._analyticsCleanupRegistered) {
    window._analyticsCleanupRegistered = true;
    window.addEventListener('beforeunload', function analyticsCleanup() {
        if (window.analyticsManager) {
            window.analyticsManager.cleanup();
        }
    });
}