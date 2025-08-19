const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * 创建限流存储
 * @returns {Object} 存储配置
 */
function createStore() {
  const redisClient = getRedisClient();
  
  if (redisClient) {
    return new RedisStore({
      sendCommand: (...args) => redisClient.call(...args),
      prefix: 'rl:', // rate limit prefix
    });
  }
  
  // 如果Redis不可用，使用内存存储
  logger.warn('Redis不可用，使用内存存储进行限流');
  return undefined; // 使用默认的内存存储
}

/**
 * 创建限流配置
 * @param {Object} options 配置选项
 * @returns {Function} 限流中间件
 */
function createRateLimit(options = {}) {
  const defaultOptions = {
    store: createStore(),
    standardHeaders: true, // 返回限流信息在 `RateLimit-*` headers
    legacyHeaders: false, // 禁用 `X-RateLimit-*` headers
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
    keyGenerator: (req) => {
      // 优先使用用户ID，其次使用IP
      return req.userId || req.ip;
    },
    handler: (req, res) => {
      logger.warn('请求被限流', {
        ip: req.ip,
        userId: req.userId,
        path: req.path,
        method: req.method,
        userAgent: req.get('User-Agent')
      });
      
      res.status(429).json({
        code: 429,
        message: '请求过于频繁，请稍后再试',
        retryAfter: Math.round(options.windowMs / 1000) || 60,
        timestamp: new Date().toISOString()
      });
    },

  };

  return rateLimit({
    ...defaultOptions,
    ...options
  });
}

/**
 * 通用限流 - 每15分钟100次请求
 */
const generalLimiter = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 限制每个IP或用户100次请求
  message: {
    code: 429,
    message: '请求过于频繁，请15分钟后再试'
  }
});

/**
 * 登录限流 - 每15分钟5次尝试
 */
const loginLimiter = createRateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 5, // 限制每个IP 5次登录尝试
  skipSuccessfulRequests: true, // 成功的请求不计入限制
  keyGenerator: (req) => {
    // 登录限流只使用IP，不使用用户ID
    return req.ip;
  },
  message: {
    code: 429,
    message: '登录尝试次数过多，请15分钟后再试'
  }
});

/**
 * 发送消息限流 - 每分钟30条消息
 */
const messageLimiter = createRateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 30, // 限制每个用户30条消息
  keyGenerator: (req) => {
    // 消息限流必须使用用户ID
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: '发送消息过于频繁，请稍后再试'
  }
});

/**
 * 好友请求限流 - 每小时10次请求
 */
const friendRequestLimiter = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 10, // 限制每个用户10次好友请求
  keyGenerator: (req) => {
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: '好友请求发送过于频繁，请1小时后再试'
  }
});

/**
 * 搜索限流 - 每分钟20次搜索
 */
const searchLimiter = createRateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 20, // 限制每个用户20次搜索
  keyGenerator: (req) => {
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: '搜索过于频繁，请稍后再试'
  }
});

/**
 * 文件上传限流 - 每小时50次上传
 */
const uploadLimiter = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 50, // 限制每个用户50次上传
  keyGenerator: (req) => {
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: '文件上传过于频繁，请1小时后再试'
  }
});

/**
 * 实名认证限流 - 每天3次尝试
 */
const realNameVerificationLimiter = createRateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24小时
  max: 3, // 限制每个用户每天3次认证尝试
  keyGenerator: (req) => {
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: '今日实名认证尝试次数已达上限，请明天再试'
  }
});

/**
 * AI聊天限流 - 每分钟10次请求
 */
const aiChatLimiter = createRateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 10, // 限制每个用户10次AI聊天
  keyGenerator: (req) => {
    return req.userId || req.ip;
  },
  message: {
    code: 429,
    message: 'AI聊天请求过于频繁，请稍后再试'
  }
});

/**
 * 密码重置限流 - 每小时3次尝试
 */
const passwordResetLimiter = createRateLimit({
  windowMs: 60 * 60 * 1000, // 1小时
  max: 3, // 限制每个IP 3次密码重置请求
  keyGenerator: (req) => {
    return req.ip; // 密码重置使用IP限制
  },
  message: {
    code: 429,
    message: '密码重置请求过于频繁，请1小时后再试'
  }
});

/**
 * 创建自定义限流器
 * @param {string} name 限流器名称
 * @param {Object} config 配置
 * @returns {Function} 限流中间件
 */
function createCustomLimiter(name, config) {
  const {
    windowMs = 15 * 60 * 1000, // 默认15分钟
    max = 100, // 默认100次
    message = '请求过于频繁',
    keyGenerator,
    skipIf
  } = config;

  return createRateLimit({
    windowMs,
    max,
    keyGenerator: keyGenerator || ((req) => req.userId || req.ip),
    skipIf,
    message: {
      code: 429,
      message
    },

  });
}

/**
 * 根据用户级别调整限流
 * @param {Object} baseLimits 基础限制配置
 * @returns {Function} 动态限流中间件
 */
function createTieredLimiter(baseLimits) {
  return (req, res, next) => {
    const user = req.user;
    let multiplier = 1;

    // 根据用户状态调整限流
    if (user) {
      if (user.verification?.isVerified) {
        multiplier = 2; // 实名用户双倍额度
      }
      
      if (user.status === 'vip') {
        multiplier = 5; // VIP用户五倍额度
      }
    }

    // 创建动态限流器
    const dynamicLimiter = createRateLimit({
      ...baseLimits,
      max: Math.floor(baseLimits.max * multiplier),
      keyGenerator: (req) => req.userId || req.ip
    });

    dynamicLimiter(req, res, next);
  };
}

/**
 * 白名单中间件
 * @param {Array} whitelist 白名单IP或用户ID列表
 * @returns {Function} 中间件
 */
function createWhitelistMiddleware(whitelist = []) {
  return (req, res, next) => {
    const identifier = req.userId || req.ip;
    
    if (whitelist.includes(identifier)) {
      logger.info('请求跳过限流（白名单）', {
        identifier,
        path: req.path
      });
      return next();
    }
    
    next();
  };
}

/**
 * 获取限流状态
 * @param {Object} req 请求对象
 * @returns {Object} 限流状态信息
 */
async function getRateLimitStatus(req) {
  const store = createStore();
  if (!store) {
    return { available: true, message: '限流信息不可用' };
  }

  try {
    const key = req.userId || req.ip;
    const hits = await store.totalHits(key);
    
    return {
      available: true,
      key,
      hits,
      remaining: Math.max(0, 100 - hits), // 假设默认限制100
      resetTime: new Date(Date.now() + 15 * 60 * 1000) // 假设15分钟窗口
    };
  } catch (error) {
    logger.error('获取限流状态失败:', error);
    return { available: false, error: error.message };
  }
}

/**
 * 限流监控中间件
 */
const rateLimitMonitor = (req, res, next) => {
  const originalSend = res.send;
  
  res.send = function(data) {
    // 记录限流相关的头信息
    const rateLimitHeaders = {};
    Object.keys(res.getHeaders()).forEach(header => {
      if (header.toLowerCase().startsWith('ratelimit-')) {
        rateLimitHeaders[header] = res.getHeader(header);
      }
    });

    if (Object.keys(rateLimitHeaders).length > 0) {
      logger.info('限流信息', {
        path: req.path,
        method: req.method,
        userId: req.userId,
        ip: req.ip,
        headers: rateLimitHeaders
      });
    }

    originalSend.call(this, data);
  };

  next();
};

module.exports = {
  // 预定义限流器
  generalLimiter,
  loginLimiter,
  messageLimiter,
  friendRequestLimiter,
  searchLimiter,
  uploadLimiter,
  realNameVerificationLimiter,
  aiChatLimiter,
  passwordResetLimiter,
  
  // 工厂函数
  createRateLimit,
  createCustomLimiter,
  createTieredLimiter,
  createWhitelistMiddleware,
  
  // 工具函数
  getRateLimitStatus,
  rateLimitMonitor
};