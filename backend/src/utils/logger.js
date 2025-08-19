const winston = require('winston');
const path = require('path');

/**
 * 日志配置
 */
class LoggerConfig {
  constructor() {
    // 在开发环境下默认使用debug级别，生产环境使用info级别
    this.logLevel = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'development' ? 'debug' : 'info');
    this.logDir = process.env.LOG_DIR || 'logs';
    this.maxFiles = process.env.LOG_MAX_FILES || 14; // 保留14天
    this.maxSize = process.env.LOG_MAX_SIZE || '20m';
    
    this._ensureLogDir();
    this.logger = this._createLogger();
  }

  /**
   * 确保日志目录存在
   * @private
   */
  _ensureLogDir() {
    const fs = require('fs');
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 创建Winston日志器
   * @private
   */
  _createLogger() {
    // 自定义日志格式
    const logFormat = winston.format.combine(
      winston.format.timestamp({
        format: 'YYYY-MM-DD HH:mm:ss.SSS'
      }),
      winston.format.errors({ stack: true }),
      winston.format.json(),
      winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let logMessage = `${timestamp} [${level.toUpperCase()}]: ${message}`;
        
        // 添加元数据
        if (Object.keys(meta).length > 0) {
          logMessage += ` | ${JSON.stringify(meta)}`;
        }
        
        // 添加错误堆栈
        if (stack) {
          logMessage += `\n${stack}`;
        }
        
        return logMessage;
      })
    );

    // 控制台格式（开发环境使用彩色输出）
    const consoleFormat = winston.format.combine(
      winston.format.colorize({ all: true }),
      winston.format.timestamp({
        format: 'HH:mm:ss.SSS'
      }),
      winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let logMessage = `${timestamp} ${level}: ${message}`;
        
        // 在开发环境显示更多信息
        if (process.env.NODE_ENV === 'development' && Object.keys(meta).length > 0) {
          logMessage += ` ${JSON.stringify(meta, null, 2)}`;
        }
        
        if (stack) {
          logMessage += `\n${stack}`;
        }
        
        return logMessage;
      })
    );

    const transports = [];

    // 控制台输出
    transports.push(
      new winston.transports.Console({
        format: consoleFormat,
        level: this.logLevel
      })
    );

    // 文件输出 - 所有日志
    transports.push(
      new winston.transports.File({
        filename: path.join(this.logDir, 'combined.log'),
        format: logFormat,
        level: this.logLevel,
        maxFiles: this.maxFiles,
        maxsize: this.maxSize,
        tailable: true
      })
    );

    // 文件输出 - 错误日志
    transports.push(
      new winston.transports.File({
        filename: path.join(this.logDir, 'error.log'),
        format: logFormat,
        level: 'error',
        maxFiles: this.maxFiles,
        maxsize: this.maxSize,
        tailable: true
      })
    );

    // 生产环境额外配置
    if (process.env.NODE_ENV === 'production') {
      // 警告日志
      transports.push(
        new winston.transports.File({
          filename: path.join(this.logDir, 'warn.log'),
          format: logFormat,
          level: 'warn',
          maxFiles: this.maxFiles,
          maxsize: this.maxSize,
          tailable: true
        })
      );
    }

    return winston.createLogger({
      level: this.logLevel,
      format: logFormat,
      defaultMeta: {
        service: 'jiyicard-backend',
        version: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        hostname: require('os').hostname(),
        pid: process.pid
      },
      transports,
      // 异常和拒绝处理
      exceptionHandlers: [
        new winston.transports.File({
          filename: path.join(this.logDir, 'exceptions.log'),
          maxFiles: this.maxFiles,
          maxsize: this.maxSize
        })
      ],
      rejectionHandlers: [
        new winston.transports.File({
          filename: path.join(this.logDir, 'rejections.log'),
          maxFiles: this.maxFiles,
          maxsize: this.maxSize
        })
      ],
      exitOnError: false
    });
  }

  /**
   * 获取日志器实例
   */
  getLogger() {
    return this.logger;
  }

  /**
   * 添加请求日志中间件格式化器
   */
  createRequestLogger() {
    return (req, res, next) => {
      const start = Date.now();
      
      // 记录请求开始
      this.logger.info('请求开始', {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.userId,
        requestId: req.requestId
      });

      // 监听响应结束
      res.on('finish', () => {
        const duration = Date.now() - start;
        const level = res.statusCode >= 400 ? 'error' : 'info';
        
        this.logger.log(level, '请求完成', {
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          contentLength: res.get('Content-Length'),
          userId: req.userId,
          requestId: req.requestId
        });
      });

      next();
    };
  }

  /**
   * 创建结构化日志记录器
   */
  createStructuredLogger(module) {
    return {
      info: (message, meta = {}) => {
        this.logger.info(message, { module, ...meta });
      },
      warn: (message, meta = {}) => {
        this.logger.warn(message, { module, ...meta });
      },
      error: (message, error = null, meta = {}) => {
        const errorMeta = error ? {
          error: error.message,
          stack: error.stack,
          ...meta
        } : meta;
        
        this.logger.error(message, { module, ...errorMeta });
      },
      debug: (message, meta = {}) => {
        this.logger.debug(message, { module, ...meta });
      }
    };
  }

  /**
   * 记录数据库操作
   */
  logDatabaseOperation(operation, collection, query = {}, result = {}) {
    this.logger.info('数据库操作', {
      operation,
      collection,
      query: this._sanitizeQuery(query),
      resultCount: result.length || (result.modifiedCount !== undefined ? result.modifiedCount : 'unknown'),
      executionTime: result.executionTime
    });
  }

  /**
   * 记录API响应
   */
  logApiResponse(endpoint, statusCode, responseTime, userId = null) {
    const level = statusCode >= 400 ? 'warn' : 'info';
    this.logger.log(level, 'API响应', {
      endpoint,
      statusCode,
      responseTime: `${responseTime}ms`,
      userId
    });
  }

  /**
   * 记录性能指标
   */
  logPerformanceMetric(metric, value, unit = 'ms', metadata = {}) {
    this.logger.info('性能指标', {
      metric,
      value,
      unit,
      ...metadata
    });
  }

  /**
   * 记录安全事件
   */
  logSecurityEvent(event, details = {}, level = 'warn') {
    this.logger.log(level, '安全事件', {
      securityEvent: event,
      timestamp: new Date().toISOString(),
      ...details
    });
  }

  /**
   * 清理查询对象中的敏感信息
   * @private
   */
  _sanitizeQuery(query) {
    const sanitized = { ...query };
    const sensitiveFields = ['password', 'token', 'secret', 'key', 'auth'];
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '***';
      }
    }
    
    return sanitized;
  }

  /**
   * 获取日志统计信息
   */
  async getLogStats() {
    const fs = require('fs').promises;
    const stats = {};

    try {
      const files = ['combined.log', 'error.log', 'warn.log'];
      
      for (const file of files) {
        const filePath = path.join(this.logDir, file);
        try {
          const stat = await fs.stat(filePath);
          stats[file] = {
            size: stat.size,
            modified: stat.mtime,
            exists: true
          };
        } catch (error) {
          stats[file] = { exists: false };
        }
      }
    } catch (error) {
      this.logger.error('获取日志统计失败:', error);
    }

    return stats;
  }

  /**
   * 清理旧日志文件
   */
  async cleanupOldLogs(daysToKeep = 14) {
    const fs = require('fs').promises;
    
    try {
      const files = await fs.readdir(this.logDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      let cleanedCount = 0;

      for (const file of files) {
        const filePath = path.join(this.logDir, file);
        const stat = await fs.stat(filePath);
        
        if (stat.isFile() && stat.mtime < cutoffDate) {
          await fs.unlink(filePath);
          cleanedCount++;
          this.logger.info('清理旧日志文件', { filename: file, age: stat.mtime });
        }
      }

      if (cleanedCount > 0) {
        this.logger.info(`清理完成，删除 ${cleanedCount} 个旧日志文件`);
      }

      return cleanedCount;
    } catch (error) {
      this.logger.error('清理旧日志文件失败:', error);
      return 0;
    }
  }
}

// 创建全局日志器实例
const loggerConfig = new LoggerConfig();
const logger = loggerConfig.getLogger();

// 导出日志器和工具方法
module.exports = logger;
module.exports.loggerConfig = loggerConfig;
module.exports.createRequestLogger = loggerConfig.createRequestLogger.bind(loggerConfig);
module.exports.createStructuredLogger = loggerConfig.createStructuredLogger.bind(loggerConfig);
module.exports.logDatabaseOperation = loggerConfig.logDatabaseOperation.bind(loggerConfig);
module.exports.logApiResponse = loggerConfig.logApiResponse.bind(loggerConfig);
module.exports.logPerformanceMetric = loggerConfig.logPerformanceMetric.bind(loggerConfig);
module.exports.logSecurityEvent = loggerConfig.logSecurityEvent.bind(loggerConfig);
module.exports.getLogStats = loggerConfig.getLogStats.bind(loggerConfig);
module.exports.cleanupOldLogs = loggerConfig.cleanupOldLogs.bind(loggerConfig);