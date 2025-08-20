// 设置页面管理
class SettingsManager {
    constructor() {
        this.currentSettings = {};
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadSettings();
        this.loadSystemInfo();
    }
    
    bindEvents() {
        // 表单提交事件
        Utils.DOMUtils.$('#general-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveGeneralSettings();
        });
        
        Utils.DOMUtils.$('#account-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveAccountSettings();
        });
        
        Utils.DOMUtils.$('#password-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.changePassword();
        });
        
        Utils.DOMUtils.$('#notifications-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveNotificationSettings();
        });
        
        Utils.DOMUtils.$('#privacy-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.savePrivacySettings();
        });
        
        // 删除数据相关事件
        Utils.DOMUtils.$('#delete-data-btn')?.addEventListener('click', () => {
            this.showDeleteDataModal();
        });
        
        Utils.DOMUtils.$('#delete-confirmation')?.addEventListener('input', (e) => {
            this.validateDeleteConfirmation(e.target.value);
        });
        
        Utils.DOMUtils.$('#confirm-delete-btn')?.addEventListener('click', () => {
            this.deleteAllData();
        });
        
        // 系统操作事件
        Utils.DOMUtils.$('#clear-cache-btn')?.addEventListener('click', () => {
            this.clearCache();
        });
        
        Utils.DOMUtils.$('#backup-data-btn')?.addEventListener('click', () => {
            this.backupData();
        });
        
        Utils.DOMUtils.$('#check-updates-btn')?.addEventListener('click', () => {
            this.checkUpdates();
        });
        
        // 密码确认验证
        Utils.DOMUtils.$('#confirm-password')?.addEventListener('input', (e) => {
            this.validatePasswordConfirmation();
        });
        
        Utils.DOMUtils.$('#new-password')?.addEventListener('input', (e) => {
            this.validatePasswordConfirmation();
        });
    }
    
    // 加载设置
    async loadSettings() {
        try {
            this.showLoading(true);
            
            const response = await Utils.http.get('/api/settings');
            if (!response.success) {
                throw new Error(response.message || '获取设置失败');
            }
            
            const data = response;
            this.currentSettings = data.settings || {};
            
            this.populateSettings();
            
        } catch (error) {
            console.error('加载设置失败:', error);
            this.showMessage('加载设置失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    // 填充设置表单
    populateSettings() {
        const settings = this.currentSettings;
        
        // 常规设置
        this.setFormValue('language', settings.language || 'zh-CN');
        this.setFormValue('timezone', settings.timezone || 'Asia/Shanghai');
        this.setFormValue('date-format', settings.date_format || 'YYYY-MM-DD');
        this.setFormValue('time-format', settings.time_format || '24');
        this.setFormValue('dark-mode', settings.dark_mode || false);
        this.setFormValue('auto-refresh', settings.auto_refresh || true);
        
        // 账户设置
        this.setFormValue('display-name', settings.display_name || '');
        this.setFormValue('company', settings.company || '');
        
        // 通知设置
        this.setFormValue('email-reports', settings.email_reports || false);
        this.setFormValue('email-alerts', settings.email_alerts || true);
        this.setFormValue('email-updates', settings.email_updates || true);
        this.setFormValue('email-marketing', settings.email_marketing || false);
        this.setFormValue('report-frequency', settings.report_frequency || 'weekly');
        
        // 隐私设置
        this.setFormValue('anonymize-ips', settings.anonymize_ips || true);
        this.setFormValue('respect-dnt', settings.respect_dnt || true);
        this.setFormValue('gdpr-compliance', settings.gdpr_compliance || false);
        this.setFormValue('data-retention', settings.data_retention || '365');
    }
    
    // 设置表单值
    setFormValue(id, value) {
        const element = document.getElementById(id);
        if (!element) return;
        
        if (element.type === 'checkbox') {
            element.checked = value;
        } else {
            element.value = value;
        }
    }
    
    // 获取表单值
    getFormValue(id) {
        const element = document.getElementById(id);
        if (!element) return null;
        
        if (element.type === 'checkbox') {
            return element.checked;
        } else {
            return element.value;
        }
    }
    
    // 保存常规设置
    async saveGeneralSettings() {
        try {
            const settings = {
                language: this.getFormValue('language'),
                timezone: this.getFormValue('timezone'),
                date_format: this.getFormValue('date-format'),
                time_format: this.getFormValue('time-format'),
                dark_mode: this.getFormValue('dark-mode'),
                auto_refresh: this.getFormValue('auto-refresh')
            };
            
            await this.saveSettings('general', settings);
            this.showMessage('常规设置已保存', 'success');
            
        } catch (error) {
            console.error('保存常规设置失败:', error);
            this.showMessage('保存设置失败', 'error');
        }
    }
    
    // 保存账户设置
    async saveAccountSettings() {
        try {
            const settings = {
                email: this.getFormValue('email'),
                display_name: this.getFormValue('display-name'),
                company: this.getFormValue('company')
            };
            
            await this.saveSettings('account', settings);
            this.showMessage('账户信息已更新', 'success');
            
        } catch (error) {
            console.error('保存账户设置失败:', error);
            this.showMessage('保存设置失败', 'error');
        }
    }
    
    // 更改密码
    async changePassword() {
        try {
            const currentPassword = this.getFormValue('current-password');
            const newPassword = this.getFormValue('new-password');
            const confirmPassword = this.getFormValue('confirm-password');
            
            if (newPassword !== confirmPassword) {
                this.showMessage('新密码和确认密码不匹配', 'error');
                return;
            }
            
            if (newPassword.length < 6) {
                this.showMessage('密码长度至少6位', 'error');
                return;
            }
            
            const response = await Utils.http.post('/api/change-password', {
                current_password: currentPassword,
                new_password: newPassword
            });
            
            if (!response.success) {
                throw new Error(response.message || '更改密码失败');
            }
            
            this.showMessage('密码已成功更改', 'success');
            Utils.DOMUtils.$('#password-form').reset();
            
        } catch (error) {
            console.error('更改密码失败:', error);
            this.showMessage(error.message, 'error');
        }
    }
    
    // 保存通知设置
    async saveNotificationSettings() {
        try {
            const settings = {
                email_reports: this.getFormValue('email-reports'),
                email_alerts: this.getFormValue('email-alerts'),
                email_updates: this.getFormValue('email-updates'),
                email_marketing: this.getFormValue('email-marketing'),
                report_frequency: this.getFormValue('report-frequency')
            };
            
            await this.saveSettings('notifications', settings);
            this.showMessage('通知设置已保存', 'success');
            
        } catch (error) {
            console.error('保存通知设置失败:', error);
            this.showMessage('保存设置失败', 'error');
        }
    }
    
    // 保存隐私设置
    async savePrivacySettings() {
        try {
            const settings = {
                anonymize_ips: this.getFormValue('anonymize-ips'),
                respect_dnt: this.getFormValue('respect-dnt'),
                gdpr_compliance: this.getFormValue('gdpr-compliance'),
                data_retention: this.getFormValue('data-retention')
            };
            
            await this.saveSettings('privacy', settings);
            this.showMessage('隐私设置已保存', 'success');
            
        } catch (error) {
            console.error('保存隐私设置失败:', error);
            this.showMessage('保存设置失败', 'error');
        }
    }
    
    // 通用保存设置方法
    async saveSettings(category, settings) {
        const response = await Utils.http.post('/api/settings', {
            category: category,
            settings: settings
        });
        
        if (!response.success) {
            throw new Error(response.message || '保存设置失败');
        }
        
        // 更新本地设置
        Object.assign(this.currentSettings, settings);
    }
    
    // 验证密码确认
    validatePasswordConfirmation() {
        const newPassword = this.getFormValue('new-password');
        const confirmPassword = this.getFormValue('confirm-password');
        const confirmInput = Utils.DOMUtils.$('#confirm-password');
        
        if (confirmPassword && newPassword !== confirmPassword) {
            confirmInput.setCustomValidity('密码不匹配');
            confirmInput.classList.add('is-invalid');
        } else {
            confirmInput.setCustomValidity('');
            confirmInput.classList.remove('is-invalid');
        }
    }
    
    // 显示删除数据模态框
    showDeleteDataModal() {
        const modal = new bootstrap.Modal(Utils.DOMUtils.$('#deleteDataModal'));
        modal.show();
    }
    
    // 验证删除确认
    validateDeleteConfirmation(value) {
        const confirmBtn = Utils.DOMUtils.$('#confirm-delete-btn');
        confirmBtn.disabled = value !== 'DELETE';
    }
    
    // 删除所有数据
    async deleteAllData() {
        try {
            this.showLoading(true);
            
            const response = await Utils.http.delete('/api/delete-all-data');
            
            if (!response.success) {
                throw new Error(response.message || '删除数据失败');
            }
            
            this.showMessage('所有数据已成功删除', 'success');
            
            // 关闭模态框
            const modal = bootstrap.Modal.getInstance(Utils.DOMUtils.$('#deleteDataModal'));
            modal.hide();
            
            // 重置确认输入
            Utils.DOMUtils.$('#delete-confirmation').value = '';
            Utils.DOMUtils.$('#confirm-delete-btn').disabled = true;
            
            // 刷新系统信息
            setTimeout(() => {
                this.loadSystemInfo();
            }, 1000);
            
        } catch (error) {
            console.error('删除数据失败:', error);
            this.showMessage(error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    // 清理缓存
    async clearCache() {
        try {
            this.showLoading(true);
            
            const response = await Utils.http.post('/api/clear-cache');
            
            if (!response.success) {
                throw new Error(response.message || '清理缓存失败');
            }
            
            this.showMessage('缓存已清理', 'success');
            
        } catch (error) {
            console.error('清理缓存失败:', error);
            this.showMessage('清理缓存失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    // 备份数据
    async backupData() {
        try {
            this.showLoading(true);
            
            const response = await fetch('/api/backup-data', {
                method: 'POST',
                headers: {
                    'X-CSRFToken': Utils.getCSRFToken ? Utils.getCSRFToken() : ''
                }
            });
            
            if (!response.ok) {
                throw new Error('备份数据失败');
            }
            
            // 下载备份文件
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `webanalytics-backup-${new Date().toISOString().split('T')[0]}.sql`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            this.showMessage('数据备份已下载', 'success');
            
        } catch (error) {
            console.error('备份数据失败:', error);
            this.showMessage('备份数据失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    // 检查更新
    async checkUpdates() {
        try {
            this.showLoading(true);
            
            const response = await Utils.http.get('/api/check-updates');
            
            if (!response.success) {
                throw new Error(response.message || '检查更新失败');
            }
            
            if (response.has_update) {
                this.showMessage(`发现新版本 ${response.latest_version}`, 'info');
            } else {
                this.showMessage('当前已是最新版本', 'success');
            }
            
        } catch (error) {
            console.error('检查更新失败:', error);
            this.showMessage('检查更新失败', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    // 加载系统信息
    async loadSystemInfo() {
        try {
            const response = await Utils.http.get('/api/system-info');
            if (!response.success) {
                throw new Error(response.message || '获取系统信息失败');
            }
            
            const data = response;
            const info = data.system_info;
            
            // 更新统计数据
            this.updateElement('total-websites', this.formatNumber(info.total_websites || 0));
            this.updateElement('total-pageviews', this.formatNumber(info.total_pageviews || 0));
            this.updateElement('database-size', this.formatBytes(info.database_size || 0));
            this.updateElement('uptime', this.formatUptime(info.uptime || 0));
            
            // 更新版本信息
            this.updateElement('python-version', info.python_version || '-');
            this.updateElement('flask-version', info.flask_version || '-');
            this.updateElement('db-version', info.db_version || '-');
            
        } catch (error) {
            console.error('加载系统信息失败:', error);
        }
    }
    
    // 更新元素内容
    updateElement(id, content) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = content;
        }
    }
    
    // 格式化数字
    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        }
        return num.toString();
    }
    
    // 格式化字节
    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    // 格式化运行时间
    formatUptime(seconds) {
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        
        if (days > 0) {
            return `${days}天 ${hours}小时`;
        } else if (hours > 0) {
            return `${hours}小时 ${minutes}分钟`;
        } else {
            return `${minutes}分钟`;
        }
    }
    
    // 显示消息
    showMessage(message, type = 'info') {
        const container = Utils.DOMUtils.$('#message-container');
        if (!container) return;
        
        const alertClass = {
            'success': 'alert-success',
            'error': 'alert-danger',
            'warning': 'alert-warning',
            'info': 'alert-info'
        }[type] || 'alert-info';
        
        const alertHtml = `
            <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
                ${this.escapeHtml(message)}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
        
        container.innerHTML = alertHtml;
        
        // 自动隐藏成功消息
        if (type === 'success') {
            setTimeout(() => {
                const alert = container.querySelector('.alert');
                if (alert) {
                    const bsAlert = new bootstrap.Alert(alert);
                    bsAlert.close();
                }
            }, 3000);
        }
    }
    
    // 显示/隐藏加载状态
    showLoading(show) {
        const spinner = Utils.DOMUtils.$('#loading-spinner');
        if (spinner) {
            spinner.style.display = show ? 'block' : 'none';
        }
    }
    
    // HTML转义
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    // 清理资源
    destroy() {
        // 清理事件监听器和定时器
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    window.settingsManager = new SettingsManager();
});

// 页面卸载时清理资源
window.addEventListener('beforeunload', function() {
    if (window.settingsManager) {
        window.settingsManager.destroy();
    }
});