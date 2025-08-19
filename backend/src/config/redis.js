const Redis = require('ioredis');
const logger = require('../utils/logger');

/**
 * Redis配置和连接管理
 */
class RedisConfig {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.retryAttempts = 0;
    this.maxRetries = 5;
    this.retryDelay = 1000; // 1秒
  }

  /**
   * 连接Redis
   * @returns {Promise<Redis>} Redis客户端实例
   */
  async connect() {
    try {
      if (this.client && this.isConnected) {
        return this.client;
      }

      const redisUrl = process.env.REDIS_URL;
      if (!redisUrl) {
        logger.warn('Redis URL未配置，跳过Redis连接');
        return null;
      }

      // Redis连接配置
      const config = {
        // 连接配置
        connectTimeout: 10000,
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        retryDelayOnFailover: 100,
        enableReadyCheck: false,
        maxRetriesPerRequest: null,
        
        // 重连配置
        retryOnFailover: true,
        enableOfflineQueue: false,
        
        // 连接池配置
        family: 4,
        keepAlive: true,
        
        // 键前缀
        keyPrefix: 'jiyicard:',
        
        // 序列化配置
        stringNumbers: false
      };

      // 如果Redis URL包含密码，解析配置
      if (redisUrl.includes('@')) {
        this.client = new Redis(redisUrl, config);
      } else {
        // 解析URL
        const url = new URL(redisUrl);
        config.host = url.hostname;
        config.port = parseInt(url.port) || 6379;
        config.db = parseInt(url.pathname.substring(1)) || 0;
        
        if (process.env.REDIS_PASSWORD) {
          config.password = process.env.REDIS_PASSWORD;
        }

        this.client = new Redis(config);
      }

      // 设置事件监听器
      this._setupEventListeners();

      // 连接Redis
      await this.client.connect();
      
      this.isConnected = true;
      this.retryAttempts = 0;
      
      logger.info('Redis连接成功', {
        host: this.client.options.host,
        port: this.client.options.port,
        db: this.client.options.db
      });

      return this.client;

    } catch (error) {
      this.isConnected = false;
      logger.error('Redis连接失败:', error);
      
      // 重试逻辑
      if (this.retryAttempts < this.maxRetries) {
        this.retryAttempts++;
        logger.info(`Redis重连中... (${this.retryAttempts}/${this.maxRetries})`);
        
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * this.retryAttempts));
        return this.connect();
      }
      
      throw error;
    }
  }

  /**
   * 设置事件监听器
   * @private
   */
  _setupEventListeners() {
    this.client.on('connect', () => {
      logger.info('Redis连接建立');
      this.isConnected = true;
    });

    this.client.on('ready', () => {
      logger.info('Redis准备就绪');
      this.isConnected = true;
      this.retryAttempts = 0;
    });

    this.client.on('error', (error) => {
      logger.error('Redis错误:', error);
      this.isConnected = false;
    });

    this.client.on('close', () => {
      logger.warn('Redis连接关闭');
      this.isConnected = false;
    });

    this.client.on('reconnecting', (ms) => {
      logger.info(`Redis重连中... (${ms}ms后重试)`);
    });

    this.client.on('end', () => {
      logger.warn('Redis连接结束');
      this.isConnected = false;
    });
  }

  /**
   * 断开Redis连接
   */
  async disconnect() {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      this.isConnected = false;
      logger.info('Redis连接已断开');
    }
  }

  /**
   * 获取Redis客户端
   * @returns {Redis|null} Redis客户端实例
   */
  getClient() {
    return this.client;
  }

  /**
   * 检查连接状态
   * @returns {boolean} 是否已连接
   */
  isRedisConnected() {
    return this.isConnected && this.client && this.client.status === 'ready';
  }

  /**
   * 健康检查
   * @returns {Promise<boolean>} 健康状态
   */
  async healthCheck() {
    try {
      if (!this.isRedisConnected()) {
        return false;
      }

      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis健康检查失败:', error);
      return false;
    }
  }

  /**
   * 获取连接信息
   * @returns {Object} 连接信息
   */
  getConnectionInfo() {
    if (!this.client) {
      return { connected: false };
    }

    return {
      connected: this.isConnected,
      status: this.client.status,
      host: this.client.options.host,
      port: this.client.options.port,
      db: this.client.options.db,
      retryAttempts: this.retryAttempts
    };
  }

  /**
   * 清理过期的键
   * @param {string} pattern 键模式
   * @param {number} expiredBefore 过期时间戳
   */
  async cleanupExpiredKeys(pattern = '*', expiredBefore = Date.now()) {
    try {
      if (!this.isRedisConnected()) {
        return 0;
      }

      const keys = await this.client.keys(pattern);
      let cleanedCount = 0;

      for (const key of keys) {
        const ttl = await this.client.ttl(key);
        if (ttl === -1) { // 没有过期时间的键跳过
          continue;
        }

        const expireTime = Date.now() + (ttl * 1000);
        if (expireTime < expiredBefore) {
          await this.client.del(key);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        logger.info(`清理过期Redis键: ${cleanedCount}个`);
      }

      return cleanedCount;
    } catch (error) {
      logger.error('清理过期Redis键失败:', error);
      return 0;
    }
  }
}

// 创建单例实例
const redisConfig = new RedisConfig();

/**
 * 连接Redis
 * @returns {Promise<Redis>} Redis客户端
 */
async function connectRedis() {
  return await redisConfig.connect();
}

/**
 * 获取Redis客户端
 * @returns {Redis|null} Redis客户端
 */
function getRedisClient() {
  return redisConfig.getClient();
}

/**
 * 断开Redis连接
 */
async function disconnectRedis() {
  return await redisConfig.disconnect();
}

/**
 * 缓存装饰器
 * @param {string} keyPrefix 键前缀
 * @param {number} ttl 过期时间（秒）
 * @returns {Function} 装饰器函数
 */
function cache(keyPrefix, ttl = 3600) {
  return function(target, propertyName, descriptor) {
    const method = descriptor.value;

    descriptor.value = async function(...args) {
      const client = getRedisClient();
      if (!client || !redisConfig.isRedisConnected()) {
        // Redis不可用时直接调用原方法
        return await method.apply(this, args);
      }

      try {
        // 生成缓存键
        const argsKey = args.length > 0 ? crypto.createHash('md5').update(JSON.stringify(args)).digest('hex') : 'no-args';
        const cacheKey = `${keyPrefix}:${argsKey}`;

        // 尝试从缓存获取
        const cached = await client.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }

        // 调用原方法获取结果
        const result = await method.apply(this, args);

        // 存储到缓存
        await client.setex(cacheKey, ttl, JSON.stringify(result));

        return result;
      } catch (error) {
        logger.error('缓存操作失败:', error);
        // 缓存失败时直接调用原方法
        return await method.apply(this, args);
      }
    };

    return descriptor;
  };
}

/**
 * 分布式锁
 * @param {string} key 锁键
 * @param {number} ttl 锁过期时间（毫秒）
 * @param {number} timeout 获取锁超时时间（毫秒）
 * @returns {Promise<string|null>} 锁标识符，获取失败返回null
 */
async function acquireLock(key, ttl = 10000, timeout = 5000) {
  const client = getRedisClient();
  if (!client || !redisConfig.isRedisConnected()) {
    throw new Error('Redis不可用，无法获取分布式锁');
  }

  const lockKey = `lock:${key}`;
  const lockValue = redisConfig.generateUUID();
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    const result = await client.set(lockKey, lockValue, 'PX', ttl, 'NX');
    if (result === 'OK') {
      return lockValue;
    }

    // 等待一小段时间再重试
    await new Promise(resolve => setTimeout(resolve, 10));
  }

  return null;
}

/**
 * 释放分布式锁
 * @param {string} key 锁键
 * @param {string} lockValue 锁标识符
 * @returns {Promise<boolean>} 是否成功释放
 */
async function releaseLock(key, lockValue) {
  const client = getRedisClient();
  if (!client || !redisConfig.isRedisConnected()) {
    return false;
  }

  const lockKey = `lock:${key}`;
  
  // 使用Lua脚本确保原子性
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;

  try {
    const result = await client.eval(script, 1, lockKey, lockValue);
    return result === 1;
  } catch (error) {
    logger.error('释放分布式锁失败:', error);
    return false;
  }
}

module.exports = {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  redisConfig,
  cache,
  acquireLock,
  releaseLock
};