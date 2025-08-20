/**
 * 安全访问工具
 * 提供空值检查和安全的属性访问
 */

class SafeAccess {
    /**
     * 安全获取嵌套属性
     * @param {Object} obj - 对象
     * @param {string} path - 属性路径 (如 'a.b.c')
     * @param {*} defaultValue - 默认值
     * @returns {*} 属性值或默认值
     */
    static get(obj, path, defaultValue = undefined) {
        if (!obj || typeof obj !== 'object') {
            return defaultValue;
        }
        
        const keys = path.split('.');
        let result = obj;
        
        for (const key of keys) {
            if (result == null) {
                return defaultValue;
            }
            result = result[key];
        }
        
        return result !== undefined ? result : defaultValue;
    }
    
    /**
     * 安全设置嵌套属性
     * @param {Object} obj - 对象
     * @param {string} path - 属性路径
     * @param {*} value - 值
     * @returns {boolean} 是否设置成功
     */
    static set(obj, path, value) {
        if (!obj || typeof obj !== 'object') {
            return false;
        }
        
        const keys = path.split('.');
        const lastKey = keys.pop();
        let target = obj;
        
        for (const key of keys) {
            if (!(key in target) || typeof target[key] !== 'object') {
                target[key] = {};
            }
            target = target[key];
        }
        
        target[lastKey] = value;
        return true;
    }
    
    /**
     * 检查嵌套属性是否存在
     * @param {Object} obj - 对象
     * @param {string} path - 属性路径
     * @returns {boolean} 是否存在
     */
    static has(obj, path) {
        if (!obj || typeof obj !== 'object') {
            return false;
        }
        
        const keys = path.split('.');
        let current = obj;
        
        for (const key of keys) {
            if (!current || !(key in current)) {
                return false;
            }
            current = current[key];
        }
        
        return true;
    }
    
    /**
     * 安全调用函数
     * @param {Function} fn - 函数
     * @param {*} context - 上下文
     * @param {Array} args - 参数
     * @param {*} defaultValue - 默认返回值
     * @returns {*} 函数返回值或默认值
     */
    static call(fn, context = null, args = [], defaultValue = undefined) {
        if (typeof fn !== 'function') {
            return defaultValue;
        }
        
        try {
            return fn.apply(context, args);
        } catch (error) {
            console.error('Safe call error:', error);
            return defaultValue;
        }
    }
    
    /**
     * 安全的数组访问
     * @param {Array} arr - 数组
     * @param {number} index - 索引
     * @param {*} defaultValue - 默认值
     * @returns {*} 数组元素或默认值
     */
    static getArrayItem(arr, index, defaultValue = undefined) {
        if (!Array.isArray(arr) || index < 0 || index >= arr.length) {
            return defaultValue;
        }
        return arr[index];
    }
    
    /**
     * 安全的JSON解析
     * @param {string} jsonString - JSON字符串
     * @param {*} defaultValue - 默认值
     * @returns {*} 解析结果或默认值
     */
    static parseJSON(jsonString, defaultValue = null) {
        try {
            return JSON.parse(jsonString);
        } catch (error) {
            return defaultValue;
        }
    }
    
    /**
     * 安全的DOM元素访问
     * @param {string} selector - 选择器
     * @returns {Element|null} DOM元素或null
     */
    static getElement(selector) {
        try {
            return document.querySelector(selector);
        } catch (error) {
            console.error('Invalid selector:', selector);
            return null;
        }
    }
    
    /**
     * 安全的DOM元素集合访问
     * @param {string} selector - 选择器
     * @returns {NodeList|Array} DOM元素集合或空数组
     */
    static getElements(selector) {
        try {
            return document.querySelectorAll(selector);
        } catch (error) {
            console.error('Invalid selector:', selector);
            return [];
        }
    }
    
    /**
     * 链式安全访问
     * @param {*} value - 初始值
     * @returns {Object} 链式访问对象
     */
    static chain(value) {
        return new SafeChain(value);
    }
}

/**
 * 链式安全访问类
 */
class SafeChain {
    constructor(value) {
        this.value = value;
    }
    
    /**
     * 获取属性
     * @param {string} key - 属性名
     * @returns {SafeChain} 链式对象
     */
    get(key) {
        if (this.value != null && typeof this.value === 'object') {
            this.value = this.value[key];
        } else {
            this.value = undefined;
        }
        return this;
    }
    
    /**
     * 调用方法
     * @param {string} method - 方法名
     * @param {...*} args - 参数
     * @returns {SafeChain} 链式对象
     */
    call(method, ...args) {
        if (this.value != null && typeof this.value[method] === 'function') {
            try {
                this.value = this.value[method](...args);
            } catch (error) {
                console.error('Method call error:', error);
                this.value = undefined;
            }
        } else {
            this.value = undefined;
        }
        return this;
    }
    
    /**
     * 获取最终值
     * @param {*} defaultValue - 默认值
     * @returns {*} 最终值或默认值
     */
    valueOf(defaultValue = undefined) {
        return this.value !== undefined ? this.value : defaultValue;
    }
}

// 创建全局快捷方法
window.safe = SafeAccess;

// 添加到Utils
if (window.Utils) {
    window.Utils.safe = SafeAccess;
}

// 为常见的空值检查场景提供快捷方法
window.safeGet = (obj, path, defaultValue) => SafeAccess.get(obj, path, defaultValue);
window.safeCall = (fn, context, args, defaultValue) => SafeAccess.call(fn, context, args, defaultValue);
window.safeChain = (value) => SafeAccess.chain(value);