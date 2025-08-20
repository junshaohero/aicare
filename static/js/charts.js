// 图表和数据可视化JavaScript文件

// 图表配置
const CHART_CONFIG = {
    colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        success: '#28a745',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8',
        light: '#f8f9fa',
        dark: '#343a40',
        gradient: {
            blue: ['#007bff', '#0056b3'],
            green: ['#28a745', '#1e7e34'],
            orange: ['#fd7e14', '#e55100'],
            purple: ['#6f42c1', '#5a2d91'],
            red: ['#dc3545', '#c82333']
        }
    },
    defaultOptions: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: true,
                position: 'top',
                labels: {
                    usePointStyle: true,
                    padding: 20,
                    font: {
                        size: 12
                    }
                }
            },
            tooltip: {
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                titleColor: '#fff',
                bodyColor: '#fff',
                borderColor: '#007bff',
                borderWidth: 1,
                cornerRadius: 6,
                displayColors: true,
                intersect: false,
                mode: 'index'
            }
        },
        scales: {
            x: {
                grid: {
                    display: false
                },
                ticks: {
                    font: {
                        size: 11
                    },
                    color: '#6c757d'
                }
            },
            y: {
                grid: {
                    color: 'rgba(0, 0, 0, 0.1)',
                    borderDash: [2, 2]
                },
                ticks: {
                    font: {
                        size: 11
                    },
                    color: '#6c757d',
                    callback: function(value) {
                        return Utils.formatNumber(value);
                    }
                }
            }
        },
        animation: {
            duration: 1000,
            easing: 'easeInOutQuart'
        }
    }
};

// 图表管理类
class ChartManager {
    constructor() {
        this.charts = new Map();
        this.themes = {
            light: {
                backgroundColor: '#ffffff',
                textColor: '#333333',
                gridColor: 'rgba(0, 0, 0, 0.1)',
                borderColor: 'rgba(0, 0, 0, 0.2)'
            },
            dark: {
                backgroundColor: '#2d3748',
                textColor: '#ffffff',
                gridColor: 'rgba(255, 255, 255, 0.1)',
                borderColor: 'rgba(255, 255, 255, 0.2)'
            }
        };
        this.currentTheme = 'light';
        this.init();
    }
    
    init() {
        // 检测主题
        this.detectTheme();
        
        // 监听主题变化
        this.watchThemeChanges();
        
        // 设置Chart.js默认配置
        this.setupChartDefaults();
    }
    
    detectTheme() {
        const isDark = document.documentElement.classList.contains('dark-theme') ||
                      window.matchMedia('(prefers-color-scheme: dark)').matches;
        this.currentTheme = isDark ? 'dark' : 'light';
    }
    
    watchThemeChanges() {
        // 监听系统主题变化
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
            this.detectTheme();
            this.updateAllCharts();
        });
        
        // 监听手动主题切换（使用节流避免频繁更新）
        let themeUpdateTimeout;
        const observer = new MutationObserver(() => {
            clearTimeout(themeUpdateTimeout);
            themeUpdateTimeout = setTimeout(() => {
                this.detectTheme();
                this.updateAllCharts();
            }, 100); // 100ms节流延迟
        });
        
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class']
        });
        
        // 保存observer引用以便清理
        this.themeObserver = observer;
    }
    
    setupChartDefaults() {
        Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        Chart.defaults.color = this.themes[this.currentTheme].textColor;
    }
    
    createLineChart(canvasId, data, options = {}) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) {
            console.error(`Canvas with id '${canvasId}' not found`);
            return null;
        }
        
        const ctx = canvas.getContext('2d');
        
        // 合并配置
        const config = {
            type: 'line',
            data: this.processLineData(data),
            options: {
                ...CHART_CONFIG.defaultOptions,
                ...options,
                plugins: {
                    ...CHART_CONFIG.defaultOptions.plugins,
                    ...options.plugins
                }
            }
        };
        
        // 应用主题
        this.applyTheme(config);
        
        const chart = new Chart(ctx, config);
        this.charts.set(canvasId, chart);
        
        return chart;
    }
    
    createBarChart(canvasId, data, options = {}) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) {
            console.error(`Canvas with id '${canvasId}' not found`);
            return null;
        }
        
        const ctx = canvas.getContext('2d');
        
        const config = {
            type: 'bar',
            data: this.processBarData(data),
            options: {
                ...CHART_CONFIG.defaultOptions,
                ...options,
                plugins: {
                    ...CHART_CONFIG.defaultOptions.plugins,
                    ...options.plugins
                }
            }
        };
        
        this.applyTheme(config);
        
        const chart = new Chart(ctx, config);
        this.charts.set(canvasId, chart);
        
        return chart;
    }
    
    createDoughnutChart(canvasId, data, options = {}) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) {
            console.error(`Canvas with id '${canvasId}' not found`);
            return null;
        }
        
        const ctx = canvas.getContext('2d');
        
        const config = {
            type: 'doughnut',
            data: this.processDoughnutData(data),
            options: {
                ...CHART_CONFIG.defaultOptions,
                ...options,
                scales: undefined, // 饼图不需要坐标轴
                plugins: {
                    ...CHART_CONFIG.defaultOptions.plugins,
                    ...options.plugins,
                    legend: {
                        ...CHART_CONFIG.defaultOptions.plugins.legend,
                        position: 'right'
                    }
                }
            }
        };
        
        this.applyTheme(config);
        
        const chart = new Chart(ctx, config);
        this.charts.set(canvasId, chart);
        
        return chart;
    }
    
    createAreaChart(canvasId, data, options = {}) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) {
            console.error(`Canvas with id '${canvasId}' not found`);
            return null;
        }
        
        const ctx = canvas.getContext('2d');
        
        const config = {
            type: 'line',
            data: this.processAreaData(data),
            options: {
                ...CHART_CONFIG.defaultOptions,
                ...options,
                elements: {
                    line: {
                        fill: true
                    }
                },
                plugins: {
                    ...CHART_CONFIG.defaultOptions.plugins,
                    ...options.plugins
                }
            }
        };
        
        this.applyTheme(config);
        
        const chart = new Chart(ctx, config);
        this.charts.set(canvasId, chart);
        
        return chart;
    }
    
    processLineData(data) {
        return {
            labels: data.labels || [],
            datasets: data.datasets.map((dataset, index) => ({
                label: dataset.label || `数据集 ${index + 1}`,
                data: dataset.data || [],
                borderColor: dataset.borderColor || this.getColor(index),
                backgroundColor: dataset.backgroundColor || this.getColor(index, 0.1),
                borderWidth: dataset.borderWidth || 2,
                fill: dataset.fill || false,
                tension: dataset.tension || 0.4,
                pointRadius: dataset.pointRadius || 4,
                pointHoverRadius: dataset.pointHoverRadius || 6,
                pointBackgroundColor: dataset.pointBackgroundColor || this.getColor(index),
                pointBorderColor: dataset.pointBorderColor || '#ffffff',
                pointBorderWidth: dataset.pointBorderWidth || 2
            }))
        };
    }
    
    processBarData(data) {
        return {
            labels: data.labels || [],
            datasets: data.datasets.map((dataset, index) => ({
                label: dataset.label || `数据集 ${index + 1}`,
                data: dataset.data || [],
                backgroundColor: dataset.backgroundColor || this.getColor(index, 0.8),
                borderColor: dataset.borderColor || this.getColor(index),
                borderWidth: dataset.borderWidth || 1,
                borderRadius: dataset.borderRadius || 4,
                borderSkipped: false
            }))
        };
    }
    
    processDoughnutData(data) {
        const colors = data.colors || this.generateColorPalette(data.labels.length);
        
        return {
            labels: data.labels || [],
            datasets: [{
                data: data.data || [],
                backgroundColor: colors,
                borderColor: colors.map(color => this.adjustColorBrightness(color, -20)),
                borderWidth: 2,
                hoverOffset: 4
            }]
        };
    }
    
    processAreaData(data) {
        return {
            labels: data.labels || [],
            datasets: data.datasets.map((dataset, index) => ({
                label: dataset.label || `数据集 ${index + 1}`,
                data: dataset.data || [],
                borderColor: dataset.borderColor || this.getColor(index),
                backgroundColor: this.createGradient(index),
                borderWidth: dataset.borderWidth || 2,
                fill: true,
                tension: dataset.tension || 0.4,
                pointRadius: dataset.pointRadius || 0,
                pointHoverRadius: dataset.pointHoverRadius || 4
            }))
        };
    }
    
    getColor(index, alpha = 1) {
        const colors = [
            CHART_CONFIG.colors.primary,
            CHART_CONFIG.colors.success,
            CHART_CONFIG.colors.warning,
            CHART_CONFIG.colors.danger,
            CHART_CONFIG.colors.info,
            '#6f42c1', // purple
            '#fd7e14', // orange
            '#20c997', // teal
            '#e83e8c', // pink
            '#6c757d'  // gray
        ];
        
        const color = colors[index % colors.length];
        
        if (alpha < 1) {
            return this.hexToRgba(color, alpha);
        }
        
        return color;
    }
    
    generateColorPalette(count) {
        const colors = [];
        for (let i = 0; i < count; i++) {
            colors.push(this.getColor(i));
        }
        return colors;
    }
    
    createGradient(index) {
        const gradients = Object.values(CHART_CONFIG.colors.gradient);
        const gradient = gradients[index % gradients.length];
        
        // 这里返回颜色，实际的渐变会在渲染时创建
        return this.hexToRgba(gradient[0], 0.3);
    }
    
    hexToRgba(hex, alpha) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    
    adjustColorBrightness(color, amount) {
        const usePound = color[0] === '#';
        const col = usePound ? color.slice(1) : color;
        
        const num = parseInt(col, 16);
        let r = (num >> 16) + amount;
        let g = (num >> 8 & 0x00FF) + amount;
        let b = (num & 0x0000FF) + amount;
        
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        g = g > 255 ? 255 : g < 0 ? 0 : g;
        b = b > 255 ? 255 : b < 0 ? 0 : b;
        
        return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
    }
    
    applyTheme(config) {
        const theme = this.themes[this.currentTheme];
        
        // 应用网格颜色
        if (config.options.scales) {
            if (config.options.scales.x && config.options.scales.x.grid) {
                config.options.scales.x.grid.color = theme.gridColor;
            }
            if (config.options.scales.y && config.options.scales.y.grid) {
                config.options.scales.y.grid.color = theme.gridColor;
            }
            
            // 应用文字颜色
            if (config.options.scales.x && config.options.scales.x.ticks) {
                config.options.scales.x.ticks.color = theme.textColor;
            }
            if (config.options.scales.y && config.options.scales.y.ticks) {
                config.options.scales.y.ticks.color = theme.textColor;
            }
        }
        
        // 应用图例颜色
        if (config.options.plugins && config.options.plugins.legend) {
            config.options.plugins.legend.labels.color = theme.textColor;
        }
    }
    
    updateChart(canvasId, newData) {
        const chart = this.charts.get(canvasId);
        if (!chart) {
            console.error(`Chart with id '${canvasId}' not found`);
            return;
        }
        
        // 更新数据
        chart.data = newData;
        chart.update('active');
    }
    
    updateChartData(canvasId, newData, datasetIndex = 0) {
        const chart = this.charts.get(canvasId);
        if (!chart) {
            console.error(`Chart with id '${canvasId}' not found`);
            return;
        }
        
        if (chart.data.datasets[datasetIndex]) {
            chart.data.datasets[datasetIndex].data = newData;
            chart.update('active');
        }
    }
    
    addDataPoint(canvasId, label, data, datasetIndex = 0) {
        const chart = this.charts.get(canvasId);
        if (!chart) {
            console.error(`Chart with id '${canvasId}' not found`);
            return;
        }
        
        chart.data.labels.push(label);
        
        if (Array.isArray(data)) {
            data.forEach((value, index) => {
                if (chart.data.datasets[index]) {
                    chart.data.datasets[index].data.push(value);
                }
            });
        } else {
            if (chart.data.datasets[datasetIndex]) {
                chart.data.datasets[datasetIndex].data.push(data);
            }
        }
        
        chart.update('active');
    }
    
    removeDataPoint(canvasId, datasetIndex = 0) {
        const chart = this.charts.get(canvasId);
        if (!chart) {
            console.error(`Chart with id '${canvasId}' not found`);
            return;
        }
        
        chart.data.labels.shift();
        
        if (chart.data.datasets[datasetIndex]) {
            chart.data.datasets[datasetIndex].data.shift();
        }
        
        chart.update('active');
    }
    
    destroyChart(canvasId) {
        const chart = this.charts.get(canvasId);
        if (chart) {
            chart.destroy();
            this.charts.delete(canvasId);
        }
    }
    
    destroyAllCharts() {
        this.charts.forEach((chart, canvasId) => {
            chart.destroy();
        });
        this.charts.clear();
    }
    
    updateAllCharts() {
        this.charts.forEach((chart) => {
            this.applyTheme({ options: chart.options });
            chart.update('none');
        });
    }
    
    exportChart(canvasId, format = 'png', quality = 1.0) {
        const chart = this.charts.get(canvasId);
        if (!chart) {
            console.error(`Chart with id '${canvasId}' not found`);
            return null;
        }
        
        const canvas = chart.canvas;
        
        if (format === 'png') {
            return canvas.toDataURL('image/png', quality);
        } else if (format === 'jpeg') {
            return canvas.toDataURL('image/jpeg', quality);
        }
        
        return null;
    }
    
    downloadChart(canvasId, filename = 'chart', format = 'png') {
        const dataUrl = this.exportChart(canvasId, format);
        if (!dataUrl) {
            return;
        }
        
        const link = document.createElement('a');
        link.download = `${filename}.${format}`;
        link.href = dataUrl;
        link.click();
    }
    
    resizeChart(canvasId) {
        const chart = this.charts.get(canvasId);
        if (chart) {
            chart.resize();
        }
    }
    
    resizeAllCharts() {
        this.charts.forEach((chart) => {
            chart.resize();
        });
    }
    
    getChart(canvasId) {
        return this.charts.get(canvasId);
    }
    
    getAllCharts() {
        return Array.from(this.charts.values());
    }
    
    getChartData(canvasId) {
        const chart = this.charts.get(canvasId);
        return chart ? chart.data : null;
    }
}

// 图表工具函数
class ChartUtils {
    static formatTooltip(tooltipItem, data) {
        const label = data.datasets[tooltipItem.datasetIndex].label || '';
        const value = Utils.formatNumber(tooltipItem.parsed.y);
        return `${label}: ${value}`;
    }
    
    static formatPercentageTooltip(tooltipItem, data) {
        const total = data.datasets[0].data.reduce((sum, value) => sum + value, 0);
        const value = tooltipItem.parsed;
        const percentage = ((value / total) * 100).toFixed(1);
        return `${tooltipItem.label}: ${Utils.formatNumber(value)} (${percentage}%)`;
    }
    
    static createTimeSeriesLabels(startDate, endDate, interval = 'day') {
        const labels = [];
        const start = new Date(startDate);
        const end = new Date(endDate);
        
        let current = new Date(start);
        
        while (current <= end) {
            if (interval === 'day') {
                labels.push(Utils.formatDate(current, 'MM/DD'));
                current.setDate(current.getDate() + 1);
            } else if (interval === 'hour') {
                labels.push(Utils.formatDate(current, 'HH:mm'));
                current.setHours(current.getHours() + 1);
            } else if (interval === 'month') {
                labels.push(Utils.formatDate(current, 'YYYY/MM'));
                current.setMonth(current.getMonth() + 1);
            }
        }
        
        return labels;
    }
    
    static generateRandomData(count, min = 0, max = 100) {
        const data = [];
        for (let i = 0; i < count; i++) {
            data.push(Math.floor(Math.random() * (max - min + 1)) + min);
        }
        return data;
    }
    
    static smoothData(data, windowSize = 3) {
        const smoothed = [];
        
        for (let i = 0; i < data.length; i++) {
            const start = Math.max(0, i - Math.floor(windowSize / 2));
            const end = Math.min(data.length - 1, i + Math.floor(windowSize / 2));
            
            let sum = 0;
            let count = 0;
            
            for (let j = start; j <= end; j++) {
                sum += data[j];
                count++;
            }
            
            smoothed.push(sum / count);
        }
        
        return smoothed;
    }
    
    static calculateTrend(data) {
        if (data.length < 2) return 0;
        
        const firstValue = data[0];
        const lastValue = data[data.length - 1];
        
        if (firstValue === 0) return lastValue > 0 ? 100 : 0;
        
        return ((lastValue - firstValue) / firstValue) * 100;
    }
    
    static findPeaks(data, threshold = 0.1) {
        const peaks = [];
        
        for (let i = 1; i < data.length - 1; i++) {
            if (data[i] > data[i - 1] && data[i] > data[i + 1]) {
                const prominence = Math.min(data[i] - data[i - 1], data[i] - data[i + 1]);
                if (prominence >= threshold * Math.max(...data)) {
                    peaks.push({ index: i, value: data[i], prominence });
                }
            }
        }
        
        return peaks;
    }
}

// 页面加载完成后初始化图表管理器
document.addEventListener('DOMContentLoaded', function() {
    window.chartManager = new ChartManager();
    
    // 监听窗口大小变化
    window.addEventListener('resize', Utils.debounce(() => {
        window.chartManager.resizeAllCharts();
    }, 250));
});

// 导出到全局
window.ChartManager = ChartManager;
window.ChartUtils = ChartUtils;
window.CHART_CONFIG = CHART_CONFIG;