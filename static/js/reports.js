/**
 * 报告页面JavaScript逻辑
 * 处理报告生成、预览、下载和管理功能
 */

// 报告配置
const REPORTS_CONFIG = {
    // 刷新间隔
    refreshInterval: 30000, // 30秒
    
    // 报告类型配置
    reportTypes: {
        summary: {
            name: 'Summary Report',
            description: 'Overview of key metrics and trends',
            icon: 'fas fa-chart-pie'
        },
        detailed: {
            name: 'Detailed Analytics',
            description: 'Comprehensive analytics data',
            icon: 'fas fa-chart-bar'
        },
        traffic: {
            name: 'Traffic Analysis',
            description: 'Traffic sources and referrer analysis',
            icon: 'fas fa-exchange-alt'
        },
        geographic: {
            name: 'Geographic Report',
            description: 'Visitor geographic distribution',
            icon: 'fas fa-globe'
        },
        device: {
            name: 'Device & Browser Report',
            description: 'Device and browser usage statistics',
            icon: 'fas fa-mobile-alt'
        },
        custom: {
            name: 'Custom Report',
            description: 'Customizable metrics and dimensions',
            icon: 'fas fa-cogs'
        }
    },
    
    // 报告状态
    reportStatus: {
        pending: { text: 'Pending', class: 'badge bg-warning', icon: 'fas fa-clock' },
        generating: { text: 'Generating', class: 'badge bg-info', icon: 'fas fa-spinner fa-spin' },
        completed: { text: 'Completed', class: 'badge bg-success', icon: 'fas fa-check' },
        failed: { text: 'Failed', class: 'badge bg-danger', icon: 'fas fa-times' }
    },
    
    // 分页配置
    pagination: {
        defaultPageSize: 10,
        pageSizes: [5, 10, 25, 50]
    }
};

/**
 * 报告管理器类
 */
class ReportsManager {
    constructor() {
        this.currentPage = 1;
        this.pageSize = REPORTS_CONFIG.pagination.defaultPageSize;
        this.sortColumn = 'created_at';
        this.sortDirection = 'desc';
        this.autoRefreshInterval = null;
        this.currentReportId = null;
        
        this.init();
    }
    
    /**
     * 初始化
     */
    init() {
        this.bindEvents();
        this.loadWebsites();
        this.loadReports();
        this.startAutoRefresh();
    }
    
    /**
     * 绑定事件
     */
    bindEvents() {
        // 使用安全的DOM查询辅助函数
        const safeGetElement = (selector) => {
            try {
                return document.querySelector(selector) || document.getElementById(selector.replace('#', ''));
            } catch (e) {
                console.warn(`Element not found: ${selector}`);
                return null;
            }
        };
        
        // 生成报告按钮
        const generateBtn = safeGetElement('#generate-report-btn');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => this.showReportForm());
        }
        
        // 刷新按钮
        const refreshBtn = safeGetElement('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.refreshReports());
        }
        
        // 报告表单提交
        const reportForm = safeGetElement('#report-form');
        if (reportForm) {
            reportForm.addEventListener('submit', (e) => this.handleReportSubmit(e));
        }
        
        // 报告类型变化
        const reportTypeSelect = safeGetElement('#report-type');
        if (reportTypeSelect) {
            reportTypeSelect.addEventListener('change', (e) => this.handleReportTypeChange(e));
        }
        
        // 表格点击事件
        const reportsTable = safeGetElement('#reports-table tbody');
        if (reportsTable) {
            reportsTable.addEventListener('click', (e) => this.handleTableClick(e));
        }
        
        // 模态框事件
        this.bindModalEvents();
        
        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.stopAutoRefresh();
            } else {
                this.startAutoRefresh();
            }
        });
    }
    
    /**
     * 绑定模态框事件
     */
    bindModalEvents() {
        // 下载按钮
        const downloadPdfBtn = Utils.DOMUtils.$('#download-pdf-btn');
        if (downloadPdfBtn) {
            downloadPdfBtn.addEventListener('click', () => this.downloadReport('pdf'));
        }
        
        const downloadExcelBtn = Utils.DOMUtils.$('#download-excel-btn');
        if (downloadExcelBtn) {
            downloadExcelBtn.addEventListener('click', () => this.downloadReport('excel'));
        }
        
        const downloadReportBtn = Utils.DOMUtils.$('#download-report-btn');
        if (downloadReportBtn) {
            downloadReportBtn.addEventListener('click', () => this.downloadReport('pdf'));
        }
        
        // 删除确认
        const confirmDeleteBtn = Utils.DOMUtils.$('#confirm-delete-report-btn');
        if (confirmDeleteBtn) {
            confirmDeleteBtn.addEventListener('click', () => this.confirmDeleteReport());
        }
    }
    
    /**
     * 加载网站列表
     */
    async loadWebsites() {
        try {
            const response = await Utils.http.get('/api/websites');
            if (response.success) {
                this.populateWebsiteSelector(response.data.websites);
            }
        } catch (error) {
            console.error('Failed to load websites:', error);
        }
    }
    
    /**
     * 填充网站选择器
     */
    populateWebsiteSelector(websites) {
        const selector = Utils.DOMUtils.$('#report-website');
        if (!selector) return;
        
        selector.innerHTML = '<option value="">Select a website...</option>';
        
        websites.forEach(website => {
            const option = document.createElement('option');
            option.value = website.id;
            option.textContent = `${website.name} (${website.domain})`;
            selector.appendChild(option);
        });
    }
    
    /**
     * 显示报告表单
     */
    showReportForm() {
        // 滚动到表单
        const reportForm = Utils.DOMUtils.$('#report-form');
        if (reportForm) {
            reportForm.scrollIntoView({ behavior: 'smooth' });
            
            // 聚焦到网站选择器
            const websiteSelect = Utils.DOMUtils.$('#report-website');
            if (websiteSelect) {
                setTimeout(() => websiteSelect.focus(), 300);
            }
        }
    }
    
    /**
     * 处理报告类型变化
     */
    handleReportTypeChange(event) {
        const customOptions = Utils.DOMUtils.Utils.DOMUtils.$('#custom-report-options');
        if (!customOptions) return;
        
        if (event.target.value === 'custom') {
            customOptions.style.display = 'block';
        } else {
            customOptions.style.display = 'none';
        }
    }
    
    /**
     * 处理报告表单提交
     */
    async handleReportSubmit(event) {
        event.preventDefault();
        
        const formData = new FormData(event.target);
        const reportData = {
            website_id: formData.get('website_id'),
            report_type: formData.get('report_type'),
            start_date: formData.get('start_date'),
            end_date: formData.get('end_date')
        };
        
        // 自定义报告选项
        if (reportData.report_type === 'custom') {
            const metrics = formData.getAll('metrics');
            const dimensions = formData.getAll('dimensions');
            reportData.custom_options = { metrics, dimensions };
        }
        
        // 验证表单
        if (!this.validateReportForm(reportData)) {
            return;
        }
        
        try {
            this.setFormLoading(true);
            
            const response = await Utils.http.post('/api/reports/generate', reportData);
            
            if (response.success) {
                Utils.MessageUtils.success('Report generation started successfully!');
                this.resetReportForm();
                this.loadReports();
            } else {
                Utils.MessageUtils.error(response.message || 'Failed to generate report');
            }
        } catch (error) {
            console.error('Report generation error:', error);
            Utils.MessageUtils.error('Failed to generate report');
        } finally {
            this.setFormLoading(false);
        }
    }
    
    /**
     * 验证报告表单
     */
    validateReportForm(data) {
        if (!data.website_id) {
            Utils.MessageUtils.warning('Please select a website');
            return false;
        }
        
        if (!data.start_date || !data.end_date) {
            Utils.MessageUtils.warning('Please select date range');
            return false;
        }
        
        const startDate = new Date(data.start_date);
        const endDate = new Date(data.end_date);
        
        if (startDate > endDate) {
            Utils.MessageUtils.warning('Start date must be before end date');
            return false;
        }
        
        // 检查日期范围不超过1年
        const daysDiff = (endDate - startDate) / (1000 * 60 * 60 * 24);
        if (daysDiff > 365) {
            Utils.MessageUtils.warning('Date range cannot exceed 1 year');
            return false;
        }
        
        return true;
    }
    
    /**
     * 重置报告表单
     */
    resetReportForm() {
        const form = Utils.DOMUtils.$('#report-form');
        if (form) {
            form.reset();
            
            // 重置自定义选项显示
            const customOptions = Utils.DOMUtils.Utils.DOMUtils.$('#custom-report-options');
            if (customOptions) {
                customOptions.style.display = 'none';
            }
            
            // 重置日期范围
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - 30);
            
            const startDateInput = Utils.DOMUtils.$('#report-start-date');
            const endDateInput = Utils.DOMUtils.$('#report-end-date');
            
            if (startDateInput && endDateInput) {
                startDateInput.value = startDate.toISOString().split('T')[0];
                endDateInput.value = endDate.toISOString().split('T')[0];
            }
        }
    }
    
    /**
     * 加载报告列表
     */
    async loadReports() {
        try {
            this.showLoading(true);
            
            const params = {
                page: this.currentPage,
                page_size: this.pageSize,
                sort_by: this.sortColumn,
                sort_order: this.sortDirection
            };
            
            const response = await Utils.http.get('/api/reports', params);
            
            if (response.success) {
                this.updateReportsTable(response.data.reports);
                this.updatePagination(response.data.pagination);
                this.showEmptyState(response.data.reports.length === 0);
            } else {
                Utils.MessageUtils.error(response.message || 'Failed to load reports');
                this.showEmptyState(true);
            }
        } catch (error) {
            console.error('Failed to load reports:', error);
            Utils.MessageUtils.error('Failed to load reports');
            this.showEmptyState(true);
        } finally {
            this.showLoading(false);
        }
    }
    
    /**
     * 更新报告表格
     */
    updateReportsTable(reports) {
        const tbody = Utils.DOMUtils.$('#reports-table tbody');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        reports.forEach(report => {
            const row = this.createReportRow(report);
            tbody.appendChild(row);
        });
    }
    
    /**
     * 创建报告行
     */
    createReportRow(report) {
        const row = document.createElement('tr');
        
        const reportType = REPORTS_CONFIG.reportTypes[report.report_type] || {
            name: report.report_type,
            icon: 'fas fa-file'
        };
        
        const status = REPORTS_CONFIG.reportStatus[report.status] || {
            text: report.status,
            class: 'badge bg-secondary',
            icon: 'fas fa-question'
        };
        
        row.innerHTML = `
            <td>
                <div class="d-flex align-items-center">
                    <i class="${reportType.icon} me-2 text-primary"></i>
                    <div>
                        <div class="fw-medium">${Utils.DOMUtils.escapeHtml(report.name || reportType.name)}</div>
                        <small class="text-muted">${reportType.description || ''}</small>
                    </div>
                </div>
            </td>
            <td>
                <div class="fw-medium">${Utils.DOMUtils.escapeHtml(report.website_name)}</div>
                <small class="text-muted">${Utils.DOMUtils.escapeHtml(report.website_domain)}</small>
            </td>
            <td>
                <span class="badge bg-light text-dark">${reportType.name}</span>
            </td>
            <td>
                <div>${Utils.DateUtils.format(report.start_date)}</div>
                <small class="text-muted">to ${Utils.DateUtils.format(report.end_date)}</small>
            </td>
            <td>
                <div>${Utils.DateUtils.format(report.created_at)}</div>
                <small class="text-muted">${Utils.DateUtils.getRelativeTime(report.created_at)}</small>
            </td>
            <td>
                <span class="${status.class}">
                    <i class="${status.icon} me-1"></i>
                    ${status.text}
                </span>
            </td>
            <td>
                <div class="btn-group btn-group-sm" role="group">
                    ${report.status === 'completed' ? `
                        <button type="button" class="btn btn-outline-primary" 
                                data-action="preview" data-id="${report.id}" 
                                title="Preview Report">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button type="button" class="btn btn-outline-success" 
                                data-action="download" data-id="${report.id}" 
                                title="Download Report">
                            <i class="fas fa-download"></i>
                        </button>
                    ` : ''}
                    <button type="button" class="btn btn-outline-danger" 
                            data-action="delete" data-id="${report.id}" 
                            data-name="${Utils.DOMUtils.escapeHtml(report.name || reportType.name)}" 
                            title="Delete Report">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        
        return row;
    }
    
    /**
     * 处理表格点击事件
     */
    handleTableClick(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        
        const action = button.dataset.action;
        const reportId = button.dataset.id;
        
        switch (action) {
            case 'preview':
                this.previewReport(reportId);
                break;
            case 'download':
                this.downloadReport('pdf', reportId);
                break;
            case 'delete':
                this.showDeleteConfirm(reportId, button.dataset.name);
                break;
        }
    }
    
    /**
     * 预览报告
     */
    async previewReport(reportId) {
        try {
            const response = await Utils.http.get(`/api/reports/${reportId}`);
            
            if (response.success) {
                this.showReportPreview(response.data);
            } else {
                Utils.MessageUtils.error(response.message || 'Failed to load report');
            }
        } catch (error) {
            console.error('Failed to preview report:', error);
            Utils.MessageUtils.error('Failed to load report preview');
        }
    }
    
    /**
     * 显示报告预览
     */
    showReportPreview(reportData) {
        const modal = new bootstrap.Modal(Utils.DOMUtils.$('#report-preview-modal'));
        
        // 设置报告信息
        const titleEl = Utils.DOMUtils.$('#preview-report-title');
        const infoEl = Utils.DOMUtils.$('#preview-report-info');
        const contentEl = Utils.DOMUtils.$('#report-content');
        
        if (titleEl) {
            titleEl.textContent = reportData.name || 'Report Preview';
        }
        
        if (infoEl) {
            infoEl.textContent = `${reportData.website_name} • ${Utils.DateUtils.format(reportData.start_date)} - ${Utils.DateUtils.format(reportData.end_date)}`;
        }
        
        if (contentEl) {
            contentEl.innerHTML = this.generateReportHTML(reportData);
        }
        
        this.currentReportId = reportData.id;
        modal.show();
    }
    
    /**
     * 生成报告HTML
     */
    generateReportHTML(reportData) {
        const data = reportData.data || {};
        
        let html = `
            <div class="report-header mb-4">
                <h4>${Utils.DOMUtils.escapeHtml(reportData.name || 'Analytics Report')}</h4>
                <p class="text-muted">
                    Website: <strong>${Utils.DOMUtils.escapeHtml(reportData.website_name)}</strong><br>
                    Period: ${Utils.DateUtils.format(reportData.start_date)} - ${Utils.DateUtils.format(reportData.end_date)}<br>
                    Generated: ${Utils.DateUtils.format(reportData.created_at)}
                </p>
            </div>
        `;
        
        // 摘要指标
        if (data.summary) {
            html += `
                <div class="report-section mb-4">
                    <h5>Summary</h5>
                    <div class="row">
                        <div class="col-md-3">
                            <div class="text-center p-3 border rounded">
                                <h3 class="text-primary mb-1">${Utils.NumberUtils.format(data.summary.total_pageviews || 0)}</h3>
                                <small class="text-muted">Page Views</small>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="text-center p-3 border rounded">
                                <h3 class="text-success mb-1">${Utils.NumberUtils.format(data.summary.unique_visitors || 0)}</h3>
                                <small class="text-muted">Unique Visitors</small>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="text-center p-3 border rounded">
                                <h3 class="text-info mb-1">${Utils.NumberUtils.format(data.summary.total_sessions || 0)}</h3>
                                <small class="text-muted">Sessions</small>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="text-center p-3 border rounded">
                                <h3 class="text-warning mb-1">${Utils.NumberUtils.formatPercentage(data.summary.bounce_rate || 0)}</h3>
                                <small class="text-muted">Bounce Rate</small>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }
        
        // 热门页面
        if (data.top_pages && data.top_pages.length > 0) {
            html += `
                <div class="report-section mb-4">
                    <h5>Top Pages</h5>
                    <div class="table-responsive">
                        <table class="table table-sm">
                            <thead>
                                <tr>
                                    <th>Page</th>
                                    <th>Views</th>
                                    <th>Unique Visitors</th>
                                </tr>
                            </thead>
                            <tbody>
            `;
            
            data.top_pages.slice(0, 10).forEach(page => {
                html += `
                    <tr>
                        <td>${Utils.DOMUtils.escapeHtml(page.page)}</td>
                        <td>${Utils.NumberUtils.format(page.views)}</td>
                        <td>${Utils.NumberUtils.format(page.unique_visitors)}</td>
                    </tr>
                `;
            });
            
            html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
        
        // 地理分布
        if (data.countries && data.countries.length > 0) {
            html += `
                <div class="report-section mb-4">
                    <h5>Geographic Distribution</h5>
                    <div class="table-responsive">
                        <table class="table table-sm">
                            <thead>
                                <tr>
                                    <th>Country</th>
                                    <th>Visitors</th>
                                    <th>Percentage</th>
                                </tr>
                            </thead>
                            <tbody>
            `;
            
            data.countries.slice(0, 10).forEach(country => {
                html += `
                    <tr>
                        <td>${Utils.DOMUtils.escapeHtml(country.country)}</td>
                        <td>${Utils.NumberUtils.format(country.visitors)}</td>
                        <td>${Utils.NumberUtils.formatPercentage(country.percentage)}</td>
                    </tr>
                `;
            });
            
            html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }
        
        return html;
    }
    
    /**
     * 下载报告
     */
    async downloadReport(format = 'pdf', reportId = null) {
        const id = reportId || this.currentReportId;
        if (!id) return;
        
        try {
            const response = await fetch(`/api/reports/${id}/download?format=${format}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token') || ''}`,
                    'X-CSRFToken': Utils.getCSRFToken()
                }
            });
            
            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `report_${id}.${format}`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
                
                Utils.MessageUtils.success('Report downloaded successfully!');
            } else {
                Utils.MessageUtils.error('Failed to download report');
            }
        } catch (error) {
            console.error('Download error:', error);
            Utils.MessageUtils.error('Failed to download report');
        }
    }
    
    /**
     * 显示删除确认
     */
    showDeleteConfirm(reportId, reportName) {
        const modal = new bootstrap.Modal(Utils.DOMUtils.$('#delete-report-modal'));
        const nameEl = Utils.DOMUtils.$('#delete-report-name');
        const confirmBtn = Utils.DOMUtils.$('#confirm-delete-report-btn');
        
        if (nameEl) {
            nameEl.textContent = reportName;
        }
        
        if (confirmBtn) {
            confirmBtn.dataset.reportId = reportId;
        }
        
        modal.show();
    }
    
    /**
     * 确认删除报告
     */
    async confirmDeleteReport() {
        const confirmBtn = Utils.DOMUtils.$('#confirm-delete-report-btn');
        const reportId = confirmBtn?.dataset.reportId;
        
        if (!reportId) return;
        
        try {
            this.setDeleteLoading(true);
            
            const response = await Utils.http.delete(`/api/reports/${reportId}`);
            
            if (response.success) {
                Utils.MessageUtils.success('Report deleted successfully!');
                
                // 关闭模态框
                const modal = bootstrap.Modal.getInstance(Utils.DOMUtils.$('#delete-report-modal'));
                if (modal) {
                    modal.hide();
                }
                
                // 重新加载报告列表
                this.loadReports();
            } else {
                Utils.MessageUtils.error(response.message || 'Failed to delete report');
            }
        } catch (error) {
            console.error('Delete error:', error);
            Utils.MessageUtils.error('Failed to delete report');
        } finally {
            this.setDeleteLoading(false);
        }
    }
    
    /**
     * 更新分页
     */
    updatePagination(pagination) {
        const container = Utils.DOMUtils.$('.pagination-container');
        if (!container) return;
        
        const info = container.querySelector('.pagination-info');
        const nav = container.querySelector('.pagination');
        
        if (info) {
            const start = (pagination.page - 1) * pagination.page_size + 1;
            const end = Math.min(pagination.page * pagination.page_size, pagination.total);
            info.textContent = `Showing ${start}-${end} of ${pagination.total} reports`;
        }
        
        if (nav) {
            nav.innerHTML = '';
            
            // 上一页
            const prevLi = document.createElement('li');
            prevLi.className = `page-item ${pagination.page <= 1 ? 'disabled' : ''}`;
            prevLi.innerHTML = `
                <a class="page-link" href="#" data-page="${pagination.page - 1}">
                    <i class="fas fa-chevron-left"></i>
                </a>
            `;
            nav.appendChild(prevLi);
            
            // 页码
            const startPage = Math.max(1, pagination.page - 2);
            const endPage = Math.min(pagination.pages, pagination.page + 2);
            
            for (let i = startPage; i <= endPage; i++) {
                const li = document.createElement('li');
                li.className = `page-item ${i === pagination.page ? 'active' : ''}`;
                li.innerHTML = `<a class="page-link" href="#" data-page="${i}">${i}</a>`;
                nav.appendChild(li);
            }
            
            // 下一页
            const nextLi = document.createElement('li');
            nextLi.className = `page-item ${pagination.page >= pagination.pages ? 'disabled' : ''}`;
            nextLi.innerHTML = `
                <a class="page-link" href="#" data-page="${pagination.page + 1}">
                    <i class="fas fa-chevron-right"></i>
                </a>
            `;
            nav.appendChild(nextLi);
            
            // 绑定分页点击事件
            nav.addEventListener('click', (e) => {
                e.preventDefault();
                const link = e.target.closest('a[data-page]');
                if (link && !link.closest('.disabled')) {
                    this.changePage(parseInt(link.dataset.page));
                }
            });
        }
    }
    
    /**
     * 切换页面
     */
    changePage(page) {
        if (page !== this.currentPage) {
            this.currentPage = page;
            this.loadReports();
        }
    }
    
    /**
     * 刷新报告
     */
    refreshReports() {
        this.loadReports();
    }
    
    /**
     * 启动自动刷新
     */
    startAutoRefresh() {
        this.stopAutoRefresh();
        this.autoRefreshInterval = setInterval(() => {
            this.loadReports();
        }, REPORTS_CONFIG.refreshInterval);
    }
    
    /**
     * 停止自动刷新
     */
    stopAutoRefresh() {
        if (this.autoRefreshInterval) {
            clearInterval(this.autoRefreshInterval);
            this.autoRefreshInterval = null;
        }
    }
    
    /**
     * 设置表单加载状态
     */
    setFormLoading(loading) {
        const submitBtn = Utils.DOMUtils.$('#report-form button[type="submit"]');
        if (submitBtn) {
            if (loading) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Generating...';
            } else {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-file-alt"></i> Generate';
            }
        }
    }
    
    /**
     * 设置删除加载状态
     */
    setDeleteLoading(loading) {
        const deleteBtn = Utils.DOMUtils.$('#confirm-delete-report-btn');
        if (deleteBtn) {
            if (loading) {
                deleteBtn.disabled = true;
                deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Deleting...';
            } else {
                deleteBtn.disabled = false;
                deleteBtn.innerHTML = 'Delete';
            }
        }
    }
    
    /**
     * 显示/隐藏加载状态
     */
    showLoading(show) {
        const loading = Utils.DOMUtils.$('.loading-placeholder');
        const table = Utils.DOMUtils.$('#reports-table');
        
        if (loading) {
            loading.style.display = show ? 'block' : 'none';
        }
        if (table) {
            table.style.display = show ? 'none' : 'table';
        }
    }
    
    /**
     * 显示/隐藏空状态
     */
    showEmptyState(show) {
        const emptyState = Utils.DOMUtils.$('.empty-state');
        const table = Utils.DOMUtils.$('#reports-table');
        
        if (emptyState) {
            emptyState.style.display = show ? 'block' : 'none';
        }
        if (table) {
            table.style.display = show ? 'none' : 'table';
        }
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        this.stopAutoRefresh();
    }
}

// 全局实例
let reportsManager = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    reportsManager = new ReportsManager();
});

// 页面卸载时清理资源
window.addEventListener('beforeunload', function() {
    if (reportsManager) {
        reportsManager.cleanup();
    }
});