const logger = require('../utils/logger');

/**
 * 错误处理中间件
 */
const errorMiddleware = (err, req, res, next) => {
  // 记录详细的错误日志
  logger.error('❌ 请求处理异常:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userId: req.userId,
    userAgent: req.get('User-Agent'),
    body: req.body,
    query: req.query,
    params: req.params,
    timestamp: new Date().toISOString()
  });

  // 在开发环境下输出详细的错误信息到控制台
  if (process.env.NODE_ENV === 'development') {
    console.log('\n' + '🔴'.repeat(40));
    console.log('❌ 服务器错误详情:');
    console.log('🔴'.repeat(40));
    console.log(`📍 路径: ${req.method} ${req.path}`);
    console.log(`👤 用户: ${req.userId || '未登录'}`);
    console.log(`🌐 IP: ${req.ip || req.connection.remoteAddress}`);
    console.log(`🔍 错误类型: ${err.name || 'Unknown'}`);
    console.log(`💬 错误信息: ${err.message}`);
    
    if (req.query && Object.keys(req.query).length > 0) {
      console.log(`🔗 查询参数: ${JSON.stringify(req.query)}`);
    }
    
    if (req.body && Object.keys(req.body).length > 0) {
      console.log(`📦 请求体: ${JSON.stringify(req.body, null, 2)}`);
    }
    
    if (req.params && Object.keys(req.params).length > 0) {
      console.log(`📋 路径参数: ${JSON.stringify(req.params)}`);
    }
    
    console.log('\n📚 错误堆栈:');
    console.log(err.stack);
    console.log('🔴'.repeat(40) + '\n');
  }

  // 默认错误响应
  let statusCode = 500;
  let message = '服务器内部错误';
  let code = 500;
  let details = null;

  // 处理不同类型的错误
  if (err.name === 'ValidationError') {
    // Mongoose验证错误
    statusCode = 400;
    code = 400;
    message = '数据验证失败';
    details = Object.values(err.errors).map(error => ({
      field: error.path,
      message: error.message,
      value: error.value
    }));
  } else if (err.name === 'CastError') {
    // Mongoose类型转换错误
    statusCode = 400;
    code = 400;
    message = '无效的数据格式';
    details = {
      field: err.path,
      value: err.value,
      expectedType: err.kind
    };
  } else if (err.code === 11000) {
    // MongoDB重复键错误
    statusCode = 409;
    code = 409;
    message = '数据已存在';
    const field = Object.keys(err.keyPattern)[0];
    details = {
      field,
      message: `${field}已存在`
    };
  } else if (err.name === 'JsonWebTokenError') {
    // JWT错误
    statusCode = 401;
    code = 401;
    message = '无效的访问令牌';
  } else if (err.name === 'TokenExpiredError') {
    // JWT过期错误
    statusCode = 401;
    code = 401;
    message = '访问令牌已过期';
  } else if (err.name === 'MulterError') {
    // 文件上传错误
    statusCode = 400;
    code = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = '文件大小超出限制';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = '文件数量超出限制';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = '不支持的文件类型';
    } else {
      message = '文件上传失败';
    }
  } else if (err.type === 'entity.parse.failed') {
    // JSON解析错误
    statusCode = 400;
    code = 400;
    message = '请求数据格式错误';
  } else if (err.type === 'entity.too.large') {
    // 请求体过大错误
    statusCode = 413;
    code = 413;
    message = '请求数据过大';
  } else if (err.statusCode || err.status) {
    // 自定义状态码错误
    statusCode = err.statusCode || err.status;
    code = err.code || statusCode;
    message = err.message || message;
  }

  // 构建错误响应
  const errorResponse = {
    code,
    message,
    timestamp: new Date().toISOString(),
    path: req.path
  };

  // 在开发环境下添加详细信息
  if (process.env.NODE_ENV === 'development') {
    if (details) {
      errorResponse.details = details;
    }
    errorResponse.stack = err.stack;
  }

  // 发送错误响应
  res.status(statusCode).json(errorResponse);
};

/**
 * 404错误处理中间件
 */
const notFoundMiddleware = (req, res) => {
  logger.warn('路由未找到:', {
    path: req.path,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  res.status(404).json({
    code: 404,
    message: '请求的资源不存在',
    path: req.path,
    timestamp: new Date().toISOString()
  });
};

/**
 * 异步错误捕获包装器
 * @param {Function} fn 异步函数
 * @returns {Function} 包装后的函数
 */
const asyncErrorHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * 自定义错误类
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code || statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 业务错误类
 */
class BusinessError extends AppError {
  constructor(message, code = 400) {
    super(message, 400, code);
  }
}

/**
 * 认证错误类
 */
class AuthError extends AppError {
  constructor(message = '认证失败') {
    super(message, 401, 401);
  }
}

/**
 * 权限错误类
 */
class ForbiddenError extends AppError {
  constructor(message = '权限不足') {
    super(message, 403, 403);
  }
}

/**
 * 资源未找到错误类
 */
class NotFoundError extends AppError {
  constructor(message = '资源不存在') {
    super(message, 404, 404);
  }
}

/**
 * 冲突错误类
 */
class ConflictError extends AppError {
  constructor(message = '数据冲突') {
    super(message, 409, 409);
  }
}

/**
 * 限流错误类
 */
class RateLimitError extends AppError {
  constructor(message = '请求过于频繁') {
    super(message, 429, 429);
  }
}

/**
 * 错误响应辅助函数
 */
const sendErrorResponse = (res, error, statusCode = 500) => {
  logger.error('发送错误响应:', error);
  
  res.status(statusCode).json({
    code: statusCode,
    message: error.message || '服务器内部错误',
    timestamp: new Date().toISOString()
  });
};

/**
 * 成功响应辅助函数
 */
const sendSuccessResponse = (res, data = null, message = 'success', statusCode = 200) => {
  const response = {
    code: statusCode,
    message,
    timestamp: new Date().toISOString()
  };

  if (data !== null) {
    response.data = data;
  }

  res.status(statusCode).json(response);
};

module.exports = {
  errorMiddleware,
  notFoundMiddleware,
  asyncErrorHandler,
  AppError,
  BusinessError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  sendErrorResponse,
  sendSuccessResponse
};
