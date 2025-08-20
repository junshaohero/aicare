/**
 * 异步操作管理器
 * 处理并发请求、竞态条件和请求去重
 */

class AsyncManager {
    constructor() {
        this.pendingRequests = new Map();
        this.requestQueue = [];
        this.maxConcurrent = 5;
        this.activeRequests = 0;
        this.requestCache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5分钟缓存
    }
    
    /**
     * 执行请求并防止竞态条件
     * @param {string} key - 请求唯一标识
     * @param {Function} requestFn - 请求函数
     * @param {Object} options - 选项
     * @returns {Promise} 请求结果
     */
    async execute(key, requestFn, options = {}) {
        const {
            cache = true,
            debounce = 0,
            throttle = 0,
            sequential = false
        } = options;
        
        // 检查缓存
        if (cache && this.requestCache.has(key)) {
            const cached = this.requestCache.get(key);
            if (Date.now() - cached.timestamp < this.cacheTimeout) {
                return cached.data;
            }
            this.requestCache.delete(key);
        }
        
        // 防抖处理
        if (debounce > 0) {
            return this.debounceRequest(key, requestFn, debounce);
        }
        
        // 节流处理
        if (throttle > 0) {
            return this.throttleRequest(key, requestFn, throttle);
        }
        
        // 顺序执行
        if (sequential) {
            return this.sequentialRequest(key, requestFn);
        }
        
        // 并发控制
        return this.concurrentRequest(key, requestFn, cache);
    }
    
    /**
     * 防抖请求
     */
    async debounceRequest(key, requestFn, delay) {
        const debounceKey = `debounce_${key}`;
        
        // 取消之前的请求
        if (this.pendingRequests.has(debounceKey)) {
            const { timeoutId, reject } = this.pendingRequests.get(debounceKey);
            clearTimeout(timeoutId);
            reject(new Error('Cancelled by debounce'));
        }
        
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(async () => {
                this.pendingRequests.delete(debounceKey);
                try {
                    const result = await requestFn();
                    resolve(result);
                } catch (error) {
                    reject(error);
                }
            }, delay);
            
            this.pendingRequests.set(debounceKey, {
                timeoutId,
                resolve,
                reject
            });
        });
    }
    
    /**
     * 节流请求
     */
    async throttleRequest(key, requestFn, interval) {
        const throttleKey = `throttle_${key}`;
        const now = Date.now();
        
        if (this.pendingRequests.has(throttleKey)) {
            const { lastExecuted, promise } = this.pendingRequests.get(throttleKey);
            
            if (now - lastExecuted < interval) {
                return promise;
            }
        }
        
        const promise = requestFn();
        this.pendingRequests.set(throttleKey, {
            lastExecuted: now,
            promise
        });
        
        return promise;
    }
    
    /**
     * 顺序执行请求
     */
    async sequentialRequest(key, requestFn) {
        return new Promise((resolve, reject) => {
            this.requestQueue.push({
                key,
                requestFn,
                resolve,
                reject
            });
            
            this.processQueue();
        });
    }
    
    /**
     * 处理请求队列
     */
    async processQueue() {
        if (this.activeRequests >= this.maxConcurrent || this.requestQueue.length === 0) {
            return;
        }
        
        const { key, requestFn, resolve, reject } = this.requestQueue.shift();
        this.activeRequests++;
        
        try {
            const result = await requestFn();
            resolve(result);
        } catch (error) {
            reject(error);
        } finally {
            this.activeRequests--;
            this.processQueue();
        }
    }
    
    /**
     * 并发控制请求
     */
    async concurrentRequest(key, requestFn, cache) {
        // 使用锁机制防止竞态条件
        const existingRequest = this.pendingRequests.get(key);
        if (existingRequest) {
            return existingRequest;
        }
        
        // 创建新请求并立即存储，防止竞态
        const promise = (async () => {
            try {
                const result = await requestFn();
                
                // 缓存结果
                if (cache) {
                    this.requestCache.set(key, {
                        data: result,
                        timestamp: Date.now()
                    });
                }
                
                return result;
            } finally {
                // 确保清理pending请求
                this.pendingRequests.delete(key);
            }
        })();
        
        // 立即设置防止并发
        this.pendingRequests.set(key, promise);
        
        return promise;
    }
    
    /**
     * 取消请求
     */
    cancel(key) {
        if (this.pendingRequests.has(key)) {
            const request = this.pendingRequests.get(key);
            if (request.reject) {
                request.reject(new Error('Request cancelled'));
            }
            this.pendingRequests.delete(key);
        }
    }
    
    /**
     * 取消所有请求
     */
    cancelAll() {
        this.pendingRequests.forEach((request, key) => {
            if (request.reject) {
                request.reject(new Error('All requests cancelled'));
            }
        });
        this.pendingRequests.clear();
        this.requestQueue = [];
    }
    
    /**
     * 清除缓存
     */
    clearCache(key = null) {
        if (key) {
            this.requestCache.delete(key);
        } else {
            this.requestCache.clear();
        }
    }
    
    /**
     * 批量请求处理
     */
    async batch(requests, options = {}) {
        const { maxConcurrent = 3, failFast = false } = options;
        
        if (failFast) {
            // 快速失败模式：任何一个请求失败就停止
            return Promise.all(requests);
        } else {
            // 容错模式：收集所有结果，包括错误
            return Promise.allSettled(requests);
        }
    }
    
    /**
     * 重试机制
     */
    async retry(requestFn, options = {}) {
        const {
            maxAttempts = 3,
            delay = 1000,
            backoff = 2,
            shouldRetry = () => true
        } = options;
        
        let lastError;
        
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                return await requestFn();
            } catch (error) {
                lastError = error;
                
                if (!shouldRetry(error, attempt)) {
                    throw error;
                }
                
                if (attempt < maxAttempts - 1) {
                    const waitTime = delay * Math.pow(backoff, attempt);
                    await this.sleep(waitTime);
                }
            }
        }
        
        throw lastError;
    }
    
    /**
     * 延迟函数
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    /**
     * 创建取消令牌
     */
    createCancelToken() {
        const controller = new AbortController();
        return {
            signal: controller.signal,
            cancel: () => controller.abort()
        };
    }
}

// 创建全局实例
window.asyncManager = new AsyncManager();

// 添加到Utils
if (window.Utils) {
    window.Utils.asyncManager = window.asyncManager;
}

// 提供便捷方法
window.asyncExecute = (key, requestFn, options) => window.asyncManager.execute(key, requestFn, options);
window.asyncRetry = (requestFn, options) => window.asyncManager.retry(requestFn, options);
window.asyncBatch = (requests, options) => window.asyncManager.batch(requests, options);