const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

/**
 * JWT认证中间件
 */
const authMiddleware = async (req, res, next) => {
  try {
    // 从请求头中获取token
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 401,
        message: '访问令牌缺失或格式错误'
      });
    }

    const token = authHeader.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        code: 401,
        message: '访问令牌缺失'
      });
    }

    // 验证token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // 查找用户
    const user = await User.findById(decoded.userId)
      .select('-verification.idNumber'); // 排除敏感信息

    if (!user) {
      return res.status(401).json({
        code: 401,
        message: '用户不存在'
      });
    }

    if (user.status !== 'active') {
      return res.status(401).json({
        code: 401,
        message: '账户已被禁用'
      });
    }

    // 更新最后活跃时间
    user.lastActiveAt = new Date();
    await user.save();

    // 将用户信息添加到请求对象
    req.user = user;
    req.userId = user._id;
    
    next();
  } catch (error) {
    logger.error('认证失败:', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        code: 401,
        message: '无效的访问令牌'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        code: 401,
        message: '访问令牌已过期'
      });
    }

    res.status(500).json({
      code: 500,
      message: '认证服务异常'
    });
  }
};

/**
 * 可选认证中间件（不强制要求登录）
 */
const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // 没有token，继续执行
    }

    const token = authHeader.replace('Bearer ', '');
    
    if (!token) {
      return next(); // 没有token，继续执行
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-verification.idNumber');

    if (user && user.status === 'active') {
      req.user = user;
      req.userId = user._id;
      
      // 更新最后活跃时间
      user.lastActiveAt = new Date();
      await user.save();
    }

    next();
  } catch (error) {
    // 可选认证失败时不返回错误，继续执行
    logger.warn('可选认证失败:', error.message);
    next();
  }
};

/**
 * 角色验证中间件
 * @param {Array} allowedRoles 允许的角色列表
 */
const roleMiddleware = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        code: 401,
        message: '需要登录'
      });
    }

    const userRole = req.user.role || 'user';
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        code: 403,
        message: '权限不足'
      });
    }

    next();
  };
};

/**
 * 实名认证验证中间件
 */
const verificationMiddleware = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      code: 401,
      message: '需要登录'
    });
  }

  if (!req.user.verification || !req.user.verification.isVerified) {
    return res.status(403).json({
      code: 403,
      message: '需要实名认证'
    });
  }

  next();
};

module.exports = {
  authMiddleware,
  optionalAuthMiddleware,
  roleMiddleware,
  verificationMiddleware
};
