/**
 * 网站管理页面JavaScript逻辑
 * 处理网站的添加、编辑、删除、跟踪代码生成等功能
 */

// 网站管理配置
const WEBSITES_CONFIG = {
    // 表单验证规则
    validation: {
        name: {
            required: true,
            minLength: 2,
            maxLength: 100
        },
        domain: {
            required: true,
            pattern: /^[a-zA-Z0-9][a-zA-Z0-9-]{1,61}[a-zA-Z0-9]\.[a-zA-Z]{2,}$/
        },
        description: {
            maxLength: 500
        }
    },
    
    // 分页配置
    pagination: {
        defaultPageSize: 10,
        pageSizes: [5, 10, 20, 50]
    },
    
    // 跟踪代码模板
    trackingCodeTemplate: `<!-- Web Analytics Tracking Code -->
<script>
(function() {
    var script = document.createElement('script');
    script.src = '{TRACKING_URL}/static/js/tracker.js';
    script.async = true;
    script.onload = function() {
        if (window.wa) {
            window.wa.init({
                websiteId: '{WEBSITE_ID}',
                apiUrl: '{API_URL}'
            });
        }
    };
    document.head.appendChild(script);
})();
</script>
<!-- End Web Analytics Tracking Code -->`
};

/**
 * 网站管理器类
 */
class WebsitesManager {
    constructor() {
        this.websites = [];
        this.currentPage = 1;
        this.currentPageSize = WEBSITES_CONFIG.pagination.defaultPageSize;
        this.searchQuery = '';
        this.sortColumn = 'created_at';
        this.sortDirection = 'desc';
        this.isLoading = false;
        
        this.init();
    }
    
    /**
     * 初始化网站管理器
     */
    init() {
        this.bindEvents();
        this.initPagination();
        this.loadWebsites();
        
        console.log('WebsitesManager initialized');
    }
    
    /**
     * 绑定事件
     */
    bindEvents() {
        // 添加网站按钮
        const addWebsiteBtn = Utils.DOMUtils.$('#add-website-btn');
        if (addWebsiteBtn) {
            addWebsiteBtn.addEventListener('click', () => {
                this.showAddWebsiteModal();
            });
        }
        
        // 搜索输入框
        const searchInput = Utils.DOMUtils.$('#search-input');
        if (searchInput) {
            let searchTimeout;
            searchInput.addEventListener('input', (event) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    this.handleSearch(event.target.value);
                }, 300);
            });
        }
        
        // 页面大小选择器
        const pageSizeSelector = Utils.DOMUtils.$('#page-size-selector');
        if (pageSizeSelector) {
            pageSizeSelector.addEventListener('change', (event) => {
                this.handlePageSizeChange(parseInt(event.target.value));
            });
        }
        
        // 刷新按钮
        const refreshBtn = Utils.DOMUtils.$('#refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.refreshWebsites();
            });
        }
        
        // 网站表格事件（使用事件委托）
        const websitesTable = Utils.DOMUtils.$('#websites-table');
        if (websitesTable) {
            websitesTable.addEventListener('click', (event) => {
                this.handleTableClick(event);
            });
        }
        
        // 分页事件
        this.bindPaginationEvents();
        
        // 模态框事件
        this.bindModalEvents();
        
        // 表单事件
        this.bindFormEvents();
    }
    
    /**
     * 绑定分页事件
     */
    bindPaginationEvents() {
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
     * 绑定模态框事件
     */
    bindModalEvents() {
        // 添加/编辑网站模态框
        const websiteModal = Utils.DOMUtils.$('#website-modal');
        if (websiteModal) {
            websiteModal.addEventListener('hidden.bs.modal', () => {
                this.resetWebsiteForm();
            });
        }
        
        // 删除确认模态框
        const deleteModal = Utils.DOMUtils.$('#delete-modal');
        if (deleteModal) {
            const confirmBtn = deleteModal.querySelector('#confirm-delete-btn');
            if (confirmBtn) {
                confirmBtn.addEventListener('click', () => {
                    this.confirmDeleteWebsite();
                });
            }
        }
        
        // 跟踪代码模态框
        const trackingCodeModal = Utils.DOMUtils.$('#tracking-code-modal');
        if (trackingCodeModal) {
            const copyBtn = trackingCodeModal.querySelector('#copy-tracking-code-btn');
            if (copyBtn) {
                copyBtn.addEventListener('click', () => {
                    this.copyTrackingCode();
                });
            }
        }
    }
    
    /**
     * 绑定表单事件
     */
    bindFormEvents() {
        // 网站表单提交
        const websiteForm = Utils.DOMUtils.$('#website-form');
        if (websiteForm) {
            websiteForm.addEventListener('submit', (event) => {
                event.preventDefault();
                this.handleWebsiteFormSubmit();
            });
        }
        
        // 表单字段验证
        const formFields = Utils.DOMUtils.$$('#website-form input, #website-form textarea');
        formFields.forEach(field => {
            field.addEventListener('blur', () => {
                this.validateField(field);
            });
            
            field.addEventListener('input', () => {
                this.clearFieldError(field);
            });
        });
    }
    
    /**
     * 处理表格点击事件
     * @param {Event} event - 点击事件
     */
    handleTableClick(event) {
        const target = event.target;
        const row = target.closest('tr');
        if (!row) return;
        
        const websiteId = row.getAttribute('data-website-id');
        if (!websiteId) return;
        
        if (target.classList.contains('edit-btn')) {
            this.editWebsite(websiteId);
        } else if (target.classList.contains('delete-btn')) {
            this.showDeleteConfirmation(websiteId);
        } else if (target.classList.contains('tracking-code-btn')) {
            this.showTrackingCode(websiteId);
        } else if (target.classList.contains('toggle-status-btn')) {
            this.toggleWebsiteStatus(websiteId);
        } else if (target.classList.contains('sortable')) {
            const column = target.getAttribute('data-column');
            this.handleSort(column);
        }
    }
    
    /**
     * 初始化分页
     */
    initPagination() {
        const pageSizeSelector = Utils.DOMUtils.$('#page-size-selector');
        if (pageSizeSelector) {
            pageSizeSelector.innerHTML = '';
            
            WEBSITES_CONFIG.pagination.pageSizes.forEach(size => {
                const option = Utils.DOMUtils.createElement('option', {
                    value: size
                }, `${size} per page`);
                pageSizeSelector.appendChild(option);
            });
            
            pageSizeSelector.value = this.currentPageSize;
        }
    }
    
    /**
     * 加载网站列表
     */
    async loadWebsites() {
        // 防止并发加载
        if (this.loadingPromise) {
            return this.loadingPromise;
        }
        
        this.showLoadingState();
        
        const params = {
            page: this.currentPage,
            page_size: this.currentPageSize,
            search: this.searchQuery,
            sort_by: this.sortColumn,
            sort_direction: this.sortDirection
        };
        
        this.loadingPromise = Utils.http.get('/api/websites', params)
            .then(response => {
                if (response.success && response.data) {
                    this.websites = response.data.items || [];
                    this.updateWebsitesTable();
                    this.updatePagination(response.data.pagination);
                } else {
                    throw new Error(response.message || 'Failed to load websites');
                }
            })
            .catch(error => {
                console.error('Failed to load websites:', error);
                Utils.MessageUtils.showError('Failed to load websites');
                this.showEmptyState();
            })
            .finally(() => {
                this.hideLoadingState();
                this.loadingPromise = null;
            });
        
        return this.loadingPromise;
    }
    
    /**
     * 更新网站表格
     */
    updateWebsitesTable() {
        const tbody = Utils.DOMUtils.$('#websites-table tbody');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        if (this.websites.length === 0) {
            this.showEmptyState();
            return;
        }
        
        this.hideEmptyState();
        
        this.websites.forEach(website => {
            const row = this.createWebsiteRow(website);
            tbody.appendChild(row);
        });
    }
    
    /**
     * 创建网站行
     * @param {Object} website - 网站数据
     * @returns {HTMLElement} 表格行元素
     */
    createWebsiteRow(website) {
        const row = Utils.DOMUtils.createElement('tr', {
            'data-website-id': website.id
        });
        
        const statusBadge = website.is_active 
            ? '<span class="badge bg-success">Active</span>'
            : '<span class="badge bg-secondary">Inactive</span>';
        
        const lastDataText = website.last_data_received 
            ? Utils.DateUtils.formatRelativeTime(new Date(website.last_data_received))
            : 'Never';
        
        row.innerHTML = `
            <td>
                <div class="d-flex align-items-center">
                    <div class="website-icon me-2">
                        <i class="fas fa-globe text-primary"></i>
                    </div>
                    <div>
                        <div class="fw-bold">${Utils.DOMUtils.escapeHtml(website.name)}</div>
                        <small class="text-muted">${Utils.DOMUtils.escapeHtml(website.domain)}</small>
                    </div>
                </div>
            </td>
            <td>
                <small class="text-muted">${Utils.DOMUtils.escapeHtml(website.description || 'No description')}</small>
            </td>
            <td>${statusBadge}</td>
            <td>
                <small class="text-muted">${Utils.DateUtils.formatDate(new Date(website.created_at))}</small>
            </td>
            <td>
                <small class="text-muted">${lastDataText}</small>
            </td>
            <td>
                <div class="btn-group btn-group-sm" role="group">
                    <button type="button" class="btn btn-outline-primary edit-btn" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button type="button" class="btn btn-outline-info tracking-code-btn" title="Get Tracking Code">
                        <i class="fas fa-code"></i>
                    </button>
                    <button type="button" class="btn btn-outline-${website.is_active ? 'warning' : 'success'} toggle-status-btn" title="${website.is_active ? 'Deactivate' : 'Activate'}">
                        <i class="fas fa-${website.is_active ? 'pause' : 'play'}"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger delete-btn" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        
        return row;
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
            info.textContent = `Showing ${start}-${end} of ${total_items} websites`;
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
     * 显示添加网站模态框
     */
    showAddWebsiteModal() {
        const modal = Utils.DOMUtils.$('#website-modal');
        const title = modal?.querySelector('.modal-title');
        const form = Utils.DOMUtils.$('#website-form');
        
        if (title) title.textContent = 'Add New Website';
        if (form) form.setAttribute('data-mode', 'add');
        
        this.resetWebsiteForm();
        
        if (modal && window.bootstrap) {
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();
        }
    }
    
    /**
     * 编辑网站
     * @param {string} websiteId - 网站ID
     */
    async editWebsite(websiteId) {
        const website = this.websites.find(w => w.id === websiteId);
        if (!website) {
            Utils.MessageUtils.showError('Website not found');
            return;
        }
        
        const modal = Utils.DOMUtils.$('#website-modal');
        const title = modal?.querySelector('.modal-title');
        const form = Utils.DOMUtils.$('#website-form');
        
        if (title) title.textContent = 'Edit Website';
        if (form) form.setAttribute('data-mode', 'edit');
        
        this.populateWebsiteForm(website);
        
        if (modal && window.bootstrap) {
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();
        }
    }
    
    /**
     * 填充网站表单
     * @param {Object} website - 网站数据
     */
    populateWebsiteForm(website) {
        const form = Utils.DOMUtils.$('#website-form');
        if (!form) return;
        
        form.setAttribute('data-website-id', website.id);
        
        const nameInput = form.querySelector('#website-name');
        const domainInput = form.querySelector('#website-domain');
        const descriptionInput = form.querySelector('#website-description');
        const activeInput = form.querySelector('#website-active');
        
        if (nameInput) nameInput.value = website.name || '';
        if (domainInput) domainInput.value = website.domain || '';
        if (descriptionInput) descriptionInput.value = website.description || '';
        if (activeInput) activeInput.checked = website.is_active || false;
    }
    
    /**
     * 重置网站表单
     */
    resetWebsiteForm() {
        const form = Utils.DOMUtils.$('#website-form');
        if (!form) return;
        
        form.reset();
        form.removeAttribute('data-website-id');
        form.removeAttribute('data-mode');
        
        // 清除验证错误
        const errorElements = form.querySelectorAll('.invalid-feedback');
        errorElements.forEach(element => {
            element.textContent = '';
        });
        
        const inputElements = form.querySelectorAll('.form-control');
        inputElements.forEach(element => {
            element.classList.remove('is-invalid', 'is-valid');
        });
    }
    
    /**
     * 处理网站表单提交
     */
    async handleWebsiteFormSubmit() {
        const form = Utils.DOMUtils.$('#website-form');
        if (!form) return;
        
        if (!this.validateWebsiteForm()) {
            return;
        }
        
        const mode = form.getAttribute('data-mode');
        const websiteId = form.getAttribute('data-website-id');
        
        const formData = new FormData(form);
        const data = {
            name: formData.get('name'),
            domain: formData.get('domain'),
            description: formData.get('description'),
            is_active: formData.has('is_active')
        };
        
        this.setFormLoading(true);
        
        try {
            let response;
            
            if (mode === 'edit' && websiteId) {
                response = await Utils.http.put(`/api/websites/${websiteId}`, data);
            } else {
                response = await Utils.http.post('/api/websites', data);
            }
            
            if (response.success) {
                Utils.MessageUtils.showSuccess(
                    mode === 'edit' ? 'Website updated successfully' : 'Website added successfully'
                );
                
                // 关闭模态框
                const modal = Utils.DOMUtils.$('#website-modal');
                if (modal && window.bootstrap) {
                    const bsModal = bootstrap.Modal.getInstance(modal);
                    if (bsModal) bsModal.hide();
                }
                
                // 刷新列表
                await this.loadWebsites();
            } else {
                throw new Error(response.message || 'Failed to save website');
            }
        } catch (error) {
            console.error('Failed to save website:', error);
            Utils.MessageUtils.showError(error.message || 'Failed to save website');
        } finally {
            this.setFormLoading(false);
        }
    }
    
    /**
     * 验证网站表单
     * @returns {boolean} 验证结果
     */
    validateWebsiteForm() {
        const form = Utils.DOMUtils.$('#website-form');
        if (!form) return false;
        
        let isValid = true;
        
        const nameInput = form.querySelector('#website-name');
        const domainInput = form.querySelector('#website-domain');
        const descriptionInput = form.querySelector('#website-description');
        
        // 验证名称
        if (nameInput) {
            const nameValid = this.validateField(nameInput);
            isValid = isValid && nameValid;
        }
        
        // 验证域名
        if (domainInput) {
            const domainValid = this.validateField(domainInput);
            isValid = isValid && domainValid;
        }
        
        // 验证描述
        if (descriptionInput) {
            const descriptionValid = this.validateField(descriptionInput);
            isValid = isValid && descriptionValid;
        }
        
        return isValid;
    }
    
    /**
     * 验证字段
     * @param {HTMLElement} field - 字段元素
     * @returns {boolean} 验证结果
     */
    validateField(field) {
        const fieldName = field.name;
        const value = field.value.trim();
        const rules = WEBSITES_CONFIG.validation[fieldName];
        
        if (!rules) return true;
        
        let isValid = true;
        let errorMessage = '';
        
        // 必填验证
        if (rules.required && !value) {
            isValid = false;
            errorMessage = 'This field is required';
        }
        
        // 最小长度验证
        if (isValid && rules.minLength && value.length < rules.minLength) {
            isValid = false;
            errorMessage = `Minimum length is ${rules.minLength} characters`;
        }
        
        // 最大长度验证
        if (isValid && rules.maxLength && value.length > rules.maxLength) {
            isValid = false;
            errorMessage = `Maximum length is ${rules.maxLength} characters`;
        }
        
        // 模式验证
        if (isValid && rules.pattern && !rules.pattern.test(value)) {
            isValid = false;
            errorMessage = 'Invalid format';
        }
        
        // 显示验证结果
        if (isValid) {
            this.clearFieldError(field);
        } else {
            this.showFieldError(field, errorMessage);
        }
        
        return isValid;
    }
    
    /**
     * 显示字段错误
     * @param {HTMLElement} field - 字段元素
     * @param {string} message - 错误消息
     */
    showFieldError(field, message) {
        field.classList.remove('is-valid');
        field.classList.add('is-invalid');
        
        const feedback = field.parentNode.querySelector('.invalid-feedback');
        if (feedback) {
            feedback.textContent = message;
        }
    }
    
    /**
     * 清除字段错误
     * @param {HTMLElement} field - 字段元素
     */
    clearFieldError(field) {
        field.classList.remove('is-invalid');
        
        const feedback = field.parentNode.querySelector('.invalid-feedback');
        if (feedback) {
            feedback.textContent = '';
        }
    }
    
    /**
     * 显示删除确认
     * @param {string} websiteId - 网站ID
     */
    showDeleteConfirmation(websiteId) {
        const website = this.websites.find(w => w.id === websiteId);
        if (!website) return;
        
        const modal = Utils.DOMUtils.$('#delete-modal');
        const websiteName = modal?.querySelector('#delete-website-name');
        const confirmBtn = modal?.querySelector('#confirm-delete-btn');
        
        if (websiteName) websiteName.textContent = website.name;
        if (confirmBtn) confirmBtn.setAttribute('data-website-id', websiteId);
        
        if (modal && window.bootstrap) {
            const bsModal = new bootstrap.Modal(modal);
            bsModal.show();
        }
    }
    
    /**
     * 确认删除网站
     */
    async confirmDeleteWebsite() {
        const confirmBtn = Utils.DOMUtils.$('#confirm-delete-btn');
        const websiteId = confirmBtn?.getAttribute('data-website-id');
        
        if (!websiteId) return;
        
        this.setDeleteLoading(true);
        
        try {
            const response = await Utils.http.delete(`/api/websites/${websiteId}`);
            
            if (response.success) {
                Utils.MessageUtils.showSuccess('Website deleted successfully');
                
                // 关闭模态框
                const modal = Utils.DOMUtils.$('#delete-modal');
                if (modal && window.bootstrap) {
                    const bsModal = bootstrap.Modal.getInstance(modal);
                    if (bsModal) bsModal.hide();
                }
                
                // 刷新列表
                await this.loadWebsites();
            } else {
                throw new Error(response.message || 'Failed to delete website');
            }
        } catch (error) {
            console.error('Failed to delete website:', error);
            Utils.MessageUtils.showError(error.message || 'Failed to delete website');
        } finally {
            this.setDeleteLoading(false);
        }
    }
    
    /**
     * 显示跟踪代码
     * @param {string} websiteId - 网站ID
     */
    async showTrackingCode(websiteId) {
        const website = this.websites.find(w => w.id === websiteId);
        if (!website) return;
        
        try {
            const response = await Utils.http.get(`/api/websites/${websiteId}/tracking-code`);
            
            if (response.success && response.data) {
                const modal = Utils.DOMUtils.$('#tracking-code-modal');
                const websiteName = modal?.querySelector('#tracking-website-name');
                const codeElement = modal?.querySelector('#tracking-code');
                
                if (websiteName) websiteName.textContent = website.name;
                if (codeElement) codeElement.textContent = response.data.tracking_code;
                
                if (modal && window.bootstrap) {
                    const bsModal = new bootstrap.Modal(modal);
                    bsModal.show();
                }
            } else {
                throw new Error(response.message || 'Failed to get tracking code');
            }
        } catch (error) {
            console.error('Failed to get tracking code:', error);
            Utils.MessageUtils.showError('Failed to get tracking code');
        }
    }
    
    /**
     * 复制跟踪代码
     */
    async copyTrackingCode() {
        const codeElement = Utils.DOMUtils.$('#tracking-code');
        if (!codeElement) return;
        
        try {
            await navigator.clipboard.writeText(codeElement.textContent);
            Utils.MessageUtils.showSuccess('Tracking code copied to clipboard');
        } catch (error) {
            console.error('Failed to copy tracking code:', error);
            Utils.MessageUtils.showError('Failed to copy tracking code');
        }
    }
    
    /**
     * 切换网站状态
     * @param {string} websiteId - 网站ID
     */
    async toggleWebsiteStatus(websiteId) {
        const website = this.websites.find(w => w.id === websiteId);
        if (!website) return;
        
        try {
            const response = await Utils.http.put(`/api/websites/${websiteId}/toggle-status`);
            
            if (response.success) {
                Utils.MessageUtils.showSuccess(
                    `Website ${website.is_active ? 'deactivated' : 'activated'} successfully`
                );
                
                // 刷新列表
                await this.loadWebsites();
            } else {
                throw new Error(response.message || 'Failed to toggle website status');
            }
        } catch (error) {
            console.error('Failed to toggle website status:', error);
            Utils.MessageUtils.showError('Failed to toggle website status');
        }
    }
    
    /**
     * 处理搜索
     * @param {string} query - 搜索查询
     */
    handleSearch(query) {
        this.searchQuery = query.trim();
        this.currentPage = 1;
        this.loadWebsites();
    }
    
    /**
     * 处理页面变化
     * @param {number} page - 页码
     */
    handlePageChange(page) {
        if (page === this.currentPage) return;
        
        this.currentPage = page;
        this.loadWebsites();
    }
    
    /**
     * 处理页面大小变化
     * @param {number} pageSize - 页面大小
     */
    handlePageSizeChange(pageSize) {
        if (pageSize === this.currentPageSize) return;
        
        this.currentPageSize = pageSize;
        this.currentPage = 1;
        this.loadWebsites();
    }
    
    /**
     * 处理排序
     * @param {string} column - 列名
     */
    handleSort(column) {
        if (this.sortColumn === column) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortColumn = column;
            this.sortDirection = 'asc';
        }
        
        this.currentPage = 1;
        this.loadWebsites();
    }
    
    /**
     * 刷新网站列表
     */
    async refreshWebsites() {
        await this.loadWebsites();
        Utils.MessageUtils.showSuccess('Websites refreshed successfully');
    }
    
    /**
     * 设置表单加载状态
     * @param {boolean} loading - 是否加载中
     */
    setFormLoading(loading) {
        const submitBtn = Utils.DOMUtils.$('#website-form button[type="submit"]');
        const form = Utils.DOMUtils.$('#website-form');
        
        if (submitBtn) {
            submitBtn.disabled = loading;
            submitBtn.innerHTML = loading 
                ? '<i class="fas fa-spinner fa-spin"></i> Saving...'
                : 'Save Website';
        }
        
        if (form) {
            const inputs = form.querySelectorAll('input, textarea, select');
            inputs.forEach(input => {
                input.disabled = loading;
            });
        }
    }
    
    /**
     * 设置删除加载状态
     * @param {boolean} loading - 是否加载中
     */
    setDeleteLoading(loading) {
        const confirmBtn = Utils.DOMUtils.$('#confirm-delete-btn');
        
        if (confirmBtn) {
            confirmBtn.disabled = loading;
            confirmBtn.innerHTML = loading 
                ? '<i class="fas fa-spinner fa-spin"></i> Deleting...'
                : 'Delete';
        }
    }
    
    /**
     * 显示加载状态
     */
    showLoadingState() {
        const loadingElement = Utils.DOMUtils.$('.loading-placeholder');
        const tableElement = Utils.DOMUtils.$('#websites-table');
        
        if (loadingElement) Utils.DOMUtils.show(loadingElement);
        if (tableElement) tableElement.style.opacity = '0.5';
    }
    
    /**
     * 隐藏加载状态
     */
    hideLoadingState() {
        const loadingElement = Utils.DOMUtils.$('.loading-placeholder');
        const tableElement = Utils.DOMUtils.$('#websites-table');
        
        if (loadingElement) Utils.DOMUtils.hide(loadingElement);
        if (tableElement) tableElement.style.opacity = '1';
    }
    
    /**
     * 显示空状态
     */
    showEmptyState() {
        const emptyState = Utils.DOMUtils.$('.empty-state');
        const tableElement = Utils.DOMUtils.$('#websites-table');
        
        if (emptyState) Utils.DOMUtils.show(emptyState);
        if (tableElement) Utils.DOMUtils.hide(tableElement);
    }
    
    /**
     * 隐藏空状态
     */
    hideEmptyState() {
        const emptyState = Utils.DOMUtils.$('.empty-state');
        const tableElement = Utils.DOMUtils.$('#websites-table');
        
        if (emptyState) Utils.DOMUtils.hide(emptyState);
        if (tableElement) Utils.DOMUtils.show(tableElement);
    }
    
    /**
     * 清理资源
     */
    cleanup() {
        console.log('WebsitesManager cleaned up');
    }
}

// 页面加载完成后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.websitesManager = new WebsitesManager();
    });
} else {
    window.websitesManager = new WebsitesManager();
}

// 页面卸载时清理
window.addEventListener('beforeunload', () => {
    if (window.websitesManager) {
        window.websitesManager.cleanup();
    }
});