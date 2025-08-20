/**
 * Authentication JavaScript
 * Handles login and registration forms
 */

// Configuration
const AUTH_CONFIG = {
    // Password strength requirements
    password: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireNumbers: true,
        requireSpecialChars: true,
        specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?'
    },
    
    // Form validation
    validation: {
        username: {
            minLength: 3,
            maxLength: 50,
            pattern: /^[a-zA-Z0-9_]+$/
        },
        email: {
            pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        }
    },
    
    // Demo account credentials - 仅在开发环境使用
    // 生产环境应该从服务器获取或禁用此功能
    demo: {
        enabled: false  // 默认禁用
    }
};

/**
 * Authentication Manager Class
 */
class AuthManager {
    constructor() {
        this.currentForm = null;
        this.passwordStrength = {
            score: 0,
            feedback: ''
        };
        
        this.init();
    }
    
    /**
     * Initialize the authentication manager
     */
    init() {
        this.bindEvents();
        this.detectFormType();
        this.setupPasswordToggles();
        this.setupPasswordStrength();
        this.setupFormValidation();
    }
    
    /**
     * Detect which form we're on
     */
    detectFormType() {
        if (document.getElementById('login-form')) {
            this.currentForm = 'login';
        } else if (document.getElementById('register-form')) {
            this.currentForm = 'register';
        }
    }
    
    /**
     * Bind event listeners
     */
    bindEvents() {
        // Form submissions
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }
        
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => this.handleRegister(e));
        }
        
        // Demo account button
        const demoBtn = document.getElementById('demo-account-btn');
        if (demoBtn) {
            demoBtn.addEventListener('click', (e) => this.fillDemoCredentials(e));
        }
        
        // Password toggles
        document.addEventListener('click', (e) => {
            if (e.target.closest('.password-toggle')) {
                this.togglePassword(e.target.closest('.password-toggle'));
            }
        });
        
        // Real-time validation
        document.addEventListener('input', (e) => {
            if (e.target.matches('input[type="email"], input[type="text"], input[type="password"]')) {
                this.validateField(e.target);
            }
        });
        
        // Password strength checking
        const passwordField = document.getElementById('password');
        if (passwordField && this.currentForm === 'register') {
            passwordField.addEventListener('input', (e) => this.checkPasswordStrength(e.target));
            passwordField.addEventListener('focus', () => this.showPasswordRequirements());
            passwordField.addEventListener('blur', () => this.hidePasswordRequirements());
        }
        
        // Confirm password matching
        const confirmPasswordField = document.getElementById('confirm-password');
        if (confirmPasswordField) {
            confirmPasswordField.addEventListener('input', (e) => this.checkPasswordMatch(e.target));
        }
    }
    
    /**
     * Setup password toggle functionality
     */
    setupPasswordToggles() {
        const toggles = document.querySelectorAll('.password-toggle');
        toggles.forEach(toggle => {
            const icon = toggle.querySelector('i');
            if (icon) {
                icon.classList.add('fa-eye');
            }
        });
    }
    
    /**
     * Setup password strength indicator
     */
    setupPasswordStrength() {
        if (this.currentForm !== 'register') return;
        
        const strengthContainer = document.getElementById('password-strength');
        const requirementsContainer = document.getElementById('password-requirements');
        
        if (strengthContainer) {
            strengthContainer.style.display = 'none';
        }
        if (requirementsContainer) {
            requirementsContainer.style.display = 'none';
        }
    }
    
    /**
     * Setup form validation
     */
    setupFormValidation() {
        // Clear any existing error messages
        const errorElements = document.querySelectorAll('.field-error');
        errorElements.forEach(el => el.textContent = '');
    }
    
    /**
     * Handle login form submission
     */
    async handleLogin(event) {
        event.preventDefault();
        
        const form = event.target;
        const formData = new FormData(form);
        const submitBtn = form.querySelector('button[type="submit"]');
        
        // Validate form
        if (!this.validateLoginForm(form)) {
            return;
        }
        
        // Set loading state
        this.setFormLoading(submitBtn, true);
        this.clearMessages();
        
        try {
            const response = await fetch('/auth/login', {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            
            // Check if response is JSON
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                // If not JSON, likely an HTML error page
                throw new Error('Server returned non-JSON response');
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.showMessage('Login successful! Redirecting...', 'success');
                
                // Redirect after short delay
                setTimeout(() => {
                    window.location.href = data.redirect || '/dashboard';
                }, 1000);
            } else {
                this.showMessage(data.message || 'Login failed. Please try again.', 'error');
                
                // Show field-specific errors
                if (data.errors) {
                    this.showFieldErrors(data.errors);
                }
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showMessage('An error occurred. Please try again.', 'error');
        } finally {
            this.setFormLoading(submitBtn, false);
        }
    }
    
    /**
     * Handle registration form submission
     */
    async handleRegister(event) {
        event.preventDefault();
        
        const form = event.target;
        const formData = new FormData(form);
        const submitBtn = form.querySelector('button[type="submit"]');
        
        // Validate form
        if (!this.validateRegisterForm(form)) {
            return;
        }
        
        // Set loading state
        this.setFormLoading(submitBtn, true);
        this.clearMessages();
        
        try {
            const response = await fetch('/auth/register', {
                method: 'POST',
                body: formData,
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showMessage('Registration successful! Redirecting to login...', 'success');
                
                // Redirect to login page
                setTimeout(() => {
                    window.location.href = '/auth/login';
                }, 1500);
            } else {
                this.showMessage(data.message || 'Registration failed. Please try again.', 'error');
                
                // Show field-specific errors
                if (data.errors) {
                    this.showFieldErrors(data.errors);
                }
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showMessage('An error occurred. Please try again.', 'error');
        } finally {
            this.setFormLoading(submitBtn, false);
        }
    }
    
    /**
     * Validate login form
     */
    validateLoginForm(form) {
        let isValid = true;
        
        const email = form.querySelector('#email');
        const password = form.querySelector('#password');
        
        // Clear previous errors
        this.clearFieldErrors();
        
        // Validate email
        if (!email.value.trim()) {
            this.showFieldError('email', 'Email is required');
            isValid = false;
        } else if (!this.isValidEmail(email.value)) {
            this.showFieldError('email', 'Please enter a valid email address');
            isValid = false;
        }
        
        // Validate password
        if (!password.value.trim()) {
            this.showFieldError('password', 'Password is required');
            isValid = false;
        }
        
        return isValid;
    }
    
    /**
     * Validate registration form
     */
    validateRegisterForm(form) {
        let isValid = true;
        
        const name = form.querySelector('#name');
        const email = form.querySelector('#email');
        const password = form.querySelector('#password');
        const confirmPassword = form.querySelector('#confirm-password');
        const terms = form.querySelector('#terms');
        
        // Clear previous errors
        this.clearFieldErrors();
        
        // Validate name
        if (!name || !name.value.trim()) {
            this.showFieldError('name', 'Name is required');
            isValid = false;
        } else if (name.value.trim().length < 2) {
            this.showFieldError('name', 'Name must be at least 2 characters');
            isValid = false;
        }
        
        // Validate email
        if (!email.value.trim()) {
            this.showFieldError('email', 'Email is required');
            isValid = false;
        } else if (!this.isValidEmail(email.value)) {
            this.showFieldError('email', 'Please enter a valid email address');
            isValid = false;
        }
        
        // Validate password
        if (!password.value.trim()) {
            this.showFieldError('password', 'Password is required');
            isValid = false;
        } else if (!this.isValidPassword(password.value)) {
            this.showFieldError('password', 'Password does not meet requirements');
            isValid = false;
        }
        
        // Validate password confirmation
        if (!confirmPassword.value.trim()) {
            this.showFieldError('confirm-password', 'Please confirm your password');
            isValid = false;
        } else if (password.value !== confirmPassword.value) {
            this.showFieldError('confirm-password', 'Passwords do not match');
            isValid = false;
        }
        
        // Validate terms acceptance
        if (!terms.checked) {
            this.showFieldError('terms', 'You must agree to the terms and conditions');
            isValid = false;
        }
        
        return isValid;
    }
    
    /**
     * Validate individual field
     */
    validateField(field) {
        const fieldName = field.name || field.id;
        const value = field.value.trim();
        
        this.clearFieldError(fieldName);
        
        switch (fieldName) {
            case 'name':
                if (value && value.length < 2) {
                    this.showFieldError(fieldName, 'Name must be at least 2 characters');
                }
                break;
                
            case 'email':
                if (value && !this.isValidEmail(value)) {
                    this.showFieldError(fieldName, 'Please enter a valid email address');
                }
                break;
                
            case 'password':
                if (this.currentForm === 'register' && value) {
                    this.checkPasswordStrength(field);
                }
                break;
                
            case 'confirm-password':
            case 'confirm_password':
                if (value) {
                    this.checkPasswordMatch(field);
                }
                break;
        }
    }
    
    /**
     * Check password strength
     */
    checkPasswordStrength(passwordField) {
        const password = passwordField.value;
        const strengthContainer = document.getElementById('password-strength');
        const strengthBar = document.getElementById('strength-bar');
        const strengthText = document.getElementById('strength-text');
        
        if (!strengthContainer || !strengthBar || !strengthText) return;
        
        if (!password) {
            strengthContainer.style.display = 'none';
            return;
        }
        
        strengthContainer.style.display = 'block';
        
        const strength = this.calculatePasswordStrength(password);
        this.passwordStrength = strength;
        
        // Update progress bar
        strengthBar.style.width = `${strength.score}%`;
        strengthBar.className = `progress-bar strength-${strength.level}`;
        
        // Update text
        strengthText.textContent = strength.feedback;
        strengthText.className = `strength-text ${strength.level}`;
        
        // Update requirements
        this.updatePasswordRequirements(password);
    }
    
    /**
     * Calculate password strength
     */
    calculatePasswordStrength(password) {
        let score = 0;
        let feedback = '';
        let level = 'weak';
        
        const checks = {
            length: password.length >= AUTH_CONFIG.password.minLength,
            uppercase: /[A-Z]/.test(password),
            lowercase: /[a-z]/.test(password),
            numbers: /\d/.test(password),
            special: new RegExp(`[${AUTH_CONFIG.password.specialChars.replace(/[\-\[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`).test(password)
        };
        
        const passedChecks = Object.values(checks).filter(Boolean).length;
        
        if (passedChecks <= 2) {
            score = 25;
            feedback = 'Weak';
            level = 'weak';
        } else if (passedChecks === 3) {
            score = 50;
            feedback = 'Fair';
            level = 'fair';
        } else if (passedChecks === 4) {
            score = 75;
            feedback = 'Good';
            level = 'good';
        } else if (passedChecks === 5) {
            score = 100;
            feedback = 'Strong';
            level = 'strong';
        }
        
        return { score, feedback, level, checks };
    }
    
    /**
     * Update password requirements display
     */
    updatePasswordRequirements(password) {
        const requirements = {
            'req-length': password.length >= AUTH_CONFIG.password.minLength,
            'req-uppercase': /[A-Z]/.test(password),
            'req-lowercase': /[a-z]/.test(password),
            'req-number': /\d/.test(password),
            'req-special': new RegExp(`[${AUTH_CONFIG.password.specialChars.replace(/[\-\[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`).test(password)
        };
        
        Object.entries(requirements).forEach(([id, met]) => {
            const element = document.getElementById(id);
            if (element) {
                const icon = element.querySelector('i');
                if (met) {
                    element.classList.add('valid');
                    if (icon) {
                        icon.className = 'fas fa-check text-success me-1';
                    }
                } else {
                    element.classList.remove('valid');
                    if (icon) {
                        icon.className = 'fas fa-times text-danger me-1';
                    }
                }
            }
        });
    }
    
    /**
     * Show password requirements
     */
    showPasswordRequirements() {
        const requirementsContainer = document.getElementById('password-requirements');
        if (requirementsContainer) {
            requirementsContainer.style.display = 'block';
        }
    }
    
    /**
     * Hide password requirements
     */
    hidePasswordRequirements() {
        const requirementsContainer = document.getElementById('password-requirements');
        const passwordField = document.getElementById('password');
        
        if (requirementsContainer && passwordField && !passwordField.value) {
            requirementsContainer.style.display = 'none';
        }
    }
    
    /**
     * Check password match
     */
    checkPasswordMatch(confirmField) {
        const passwordField = document.getElementById('password');
        const fieldName = confirmField.name || confirmField.id;
        
        if (!passwordField) return;
        
        this.clearFieldError(fieldName);
        
        if (confirmField.value && passwordField.value !== confirmField.value) {
            this.showFieldError(fieldName, 'Passwords do not match');
        }
    }
    
    /**
     * Toggle password visibility
     */
    togglePassword(toggleBtn) {
        const target = toggleBtn.dataset.target;
        const passwordField = document.getElementById(target);
        const icon = toggleBtn.querySelector('i');
        
        if (!passwordField || !icon) return;
        
        if (passwordField.type === 'password') {
            passwordField.type = 'text';
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
            toggleBtn.title = 'Hide Password';
        } else {
            passwordField.type = 'password';
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
            toggleBtn.title = 'Show Password';
        }
    }
    
    /**
     * Fill demo credentials
     */
    fillDemoCredentials(event) {
        event.preventDefault();
        
        // 从服务器获取演示凭据状态和凭据（服务端验证）
        fetch('/api/demo-credentials', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-Token': this.getCSRFToken()
            },
            credentials: 'same-origin'
        })
            .then(response => {
                if (!response.ok) {
                    throw new Error('Demo mode not available');
                }
                return response.json();
            })
            .then(data => {
                if (!data.enabled) {
                    this.showMessage('Demo mode is not available', 'warning');
                    return;
                }
                
                const emailField = document.getElementById('email');
                const passwordField = document.getElementById('password');
                
                if (emailField && passwordField && data.email) {
                    emailField.value = data.email;
                    passwordField.value = data.password || '';
                    
                    // Clear any existing errors
                    this.clearFieldErrors();
                    
                    // Show success message
                    this.showMessage('Demo credentials filled. Click "Sign In" to continue.', 'info');
                }
            })
            .catch(error => {
                console.error('Demo credentials error:', error);
                this.showMessage('Failed to load demo credentials', 'error');
            });
    }
    
    /**
     * Get CSRF token
     */
    getCSRFToken() {
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') : '';
    }
    
    /**
     * Validation helper methods
     */
    isValidEmail(email) {
        return AUTH_CONFIG.validation.email.pattern.test(email);
    }
    
    isValidUsername(username) {
        const config = AUTH_CONFIG.validation.username;
        return username.length >= config.minLength && 
               username.length <= config.maxLength && 
               config.pattern.test(username);
    }
    
    isValidPassword(password) {
        const config = AUTH_CONFIG.password;
        return password.length >= config.minLength &&
               (!config.requireUppercase || /[A-Z]/.test(password)) &&
               (!config.requireLowercase || /[a-z]/.test(password)) &&
               (!config.requireNumbers || /\d/.test(password)) &&
               (!config.requireSpecialChars || new RegExp(`[${config.specialChars.replace(/[\-\[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`).test(password));
    }
    
    /**
     * UI helper methods
     */
    setFormLoading(submitBtn, loading) {
        if (loading) {
            submitBtn.disabled = true;
            submitBtn.classList.add('loading');
        } else {
            submitBtn.disabled = false;
            submitBtn.classList.remove('loading');
        }
    }
    
    showMessage(message, type = 'info') {
        const container = document.getElementById('messages-container');
        if (!container) return;
        
        const alertClass = {
            'success': 'alert-success',
            'error': 'alert-danger',
            'warning': 'alert-warning',
            'info': 'alert-info'
        }[type] || 'alert-info';
        
        const icon = {
            'success': 'fa-check-circle',
            'error': 'fa-exclamation-circle',
            'warning': 'fa-exclamation-triangle',
            'info': 'fa-info-circle'
        }[type] || 'fa-info-circle';
        
        container.innerHTML = `
            <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
                <i class="fas ${icon} me-2"></i>
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
    }
    
    clearMessages() {
        const container = document.getElementById('messages-container');
        if (container) {
            container.innerHTML = '';
        }
    }
    
    showFieldError(fieldName, message) {
        const errorElement = document.getElementById(`${fieldName}-error`);
        if (errorElement) {
            errorElement.textContent = message;
        }
    }
    
    clearFieldError(fieldName) {
        const errorElement = document.getElementById(`${fieldName}-error`);
        if (errorElement) {
            errorElement.textContent = '';
        }
    }
    
    clearFieldErrors() {
        const errorElements = document.querySelectorAll('.field-error');
        errorElements.forEach(el => el.textContent = '');
    }
    
    showFieldErrors(errors) {
        Object.entries(errors).forEach(([field, message]) => {
            this.showFieldError(field, message);
        });
    }
    
    /**
     * Cleanup
     */
    cleanup() {
        // Remove event listeners if needed
        this.passwordStrength = null;
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.authManager = new AuthManager();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.authManager) {
        window.authManager.cleanup();
    }
});