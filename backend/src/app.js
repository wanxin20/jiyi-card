// 添加启动错误处理
process.on('uncaughtException', (error) => {
  console.error('💥 未捕获的异常:', error);
  console.error('堆栈信息:', error.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 未处理的Promise拒绝:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

console.log('🚀 开始启动应用...');

try {
  require('dotenv').config();
  console.log('✅ 环境变量加载成功');
} catch (error) {
  console.error('❌ 环境变量加载失败:', error);
  process.exit(1);
}

console.log('📦 开始加载依赖模块...');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const mongoose = require('mongoose');
const { createServer } = require('http');
const { Server } = require('socket.io');

console.log('✅ 基础依赖模块加载成功');

// 中间件
console.log('📦 加载中间件...');
try {
  var { authMiddleware } = require('./middleware/auth.middleware');
  console.log('✅ auth.middleware 加载成功');
} catch (error) {
  console.error('❌ auth.middleware 加载失败:', error);
  process.exit(1);
}

try {
  var { errorMiddleware } = require('./middleware/error.middleware');
  console.log('✅ error.middleware 加载成功');
} catch (error) {
  console.error('❌ error.middleware 加载失败:', error);
  process.exit(1);
}

try {
  var { generalLimiter } = require('./middleware/rateLimit.middleware');
  console.log('✅ rateLimit.middleware 加载成功');
} catch (error) {
  console.error('❌ rateLimit.middleware 加载失败:', error);
  process.exit(1);
}

// 路由
console.log('📦 加载路由模块...');
try {
  var authRoutes = require('./routes/auth.routes');
  console.log('✅ auth.routes 加载成功');
} catch (error) {
  console.error('❌ auth.routes 加载失败:', error);
  process.exit(1);
}

try {
  var userRoutes = require('./routes/user.routes');
  console.log('✅ user.routes 加载成功');
} catch (error) {
  console.error('❌ user.routes 加载失败:', error);
  process.exit(1);
}

try {
  var friendRoutes = require('./routes/friend.routes');
  console.log('✅ friend.routes 加载成功');
} catch (error) {
  console.error('❌ friend.routes 加载失败:', error);
  process.exit(1);
}

try {
  var chatRoutes = require('./routes/chat.routes');
  console.log('✅ chat.routes 加载成功');
} catch (error) {
  console.error('❌ chat.routes 加载失败:', error);
  process.exit(1);
}

try {
  var aiRoutes = require('./routes/ai.routes');
  console.log('✅ ai.routes 加载成功');
} catch (error) {
  console.error('❌ ai.routes 加载失败:', error);
  process.exit(1);
}

try {
  var uploadRoutes = require('./routes/upload.routes');
  console.log('✅ upload.routes 加载成功');
} catch (error) {
  console.error('❌ upload.routes 加载失败:', error);
  process.exit(1);
}

try {
  var tagRoutes = require('./routes/tag.routes');
  console.log('✅ tag.routes 加载成功');
} catch (error) {
  console.error('❌ tag.routes 加载失败:', error);
  process.exit(1);
}



// 工具
console.log('📦 加载工具模块...');
try {
  var logger = require('./utils/logger');
  console.log('✅ logger 加载成功');
} catch (error) {
  console.error('❌ logger 加载失败:', error);
  process.exit(1);
}

try {
  var { connectRedis } = require('./config/redis');
  console.log('✅ redis 配置加载成功');
} catch (error) {
  console.error('❌ redis 配置加载失败:', error);
  process.exit(1);
}

console.log('🚀 创建Express应用和服务器...');
const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "https://api.jiyidianai.com", "https://jiyidianai.com"],
    methods: ["GET", "POST"],
    credentials: true
  }
});
console.log('✅ Express应用和Socket.io服务器创建成功');

// 全局中间件
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: ["http://localhost:3000", "https://api.jiyidianai.com", "https://jiyidianai.com"],
  credentials: true
}));
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// 开发环境下的简化请求日志
if (process.env.NODE_ENV === 'development') {
  app.use((req, res, next) => {
    // 只记录非静态资源的请求
    if (!req.originalUrl.includes('/uploads') && 
        !req.originalUrl.includes('/health') && 
        !req.originalUrl.includes('/ping')) {
      const timestamp = Date.now();
      
      // 记录响应信息
      const originalSend = res.send;
      res.send = function(data) {
        const duration = Date.now() - timestamp;
        console.log(`🌐 ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
        originalSend.call(this, data);
      };
    }
    
    next();
  });
}
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件服务
app.use('/uploads', express.static('uploads'));



// 限流中间件
app.use(generalLimiter);

// 数据库连接
mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
.then(() => {
  logger.info('MongoDB connected successfully');
})
.catch((err) => {
  logger.error('MongoDB connection error:', err);
  process.exit(1);
});

// Redis连接（可选）
if (process.env.REDIS_URL) {
  connectRedis()
  .then(() => {
    logger.info('Redis connected successfully');
  })
  .catch((err) => {
    logger.warn('Redis connection failed, continuing without Redis:', err.message);
  });
} else {
  logger.info('Redis not configured, continuing without Redis cache');
}

// API路由
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', authMiddleware, userRoutes);
app.use('/api/v1/friends', authMiddleware, friendRoutes);
app.use('/api/v1/conversations', authMiddleware, chatRoutes);
app.use('/api/v1/ai', authMiddleware, aiRoutes);
app.use('/api/v1/upload', authMiddleware, uploadRoutes);
app.use('/api/v1/tags', authMiddleware, tagRoutes);


// 健康检查
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});



// 快速测试端点
app.get('/ping', (req, res) => {
  res.status(200).send('pong');
});

// Socket.io处理
console.log('📦 加载Socket.io处理器...');
try {
  require('./socket/chat.socket')(io);
  console.log('✅ Socket.io处理器加载成功');
} catch (error) {
  console.error('❌ Socket.io处理器加载失败:', error);
  console.error('这可能不会影响基本功能，继续启动...');
}

// WebSocket适配器（为微信小程序提供支持）
console.log('📦 加载WebSocket适配器...');
try {
  const WebSocketAdapter = require('./socket/websocket.adapter');
  const wsAdapter = new WebSocketAdapter(server);
  console.log('✅ WebSocket适配器加载成功');
  
  // 暴露WebSocket适配器实例
  app.wsAdapter = wsAdapter;
} catch (error) {
  console.error('❌ WebSocket适配器加载失败:', error);
  console.error('这可能不会影响基本功能，继续启动...');
}

// 错误处理中间件
app.use(errorMiddleware);

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({
    code: 404,
    message: 'Route not found'
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  const startTime = new Date().toISOString();
  
  // 基础启动信息
  logger.info(`🚀 服务器启动成功 - ${startTime}`);
  logger.info(`📍 监听地址: 0.0.0.0:${PORT}`);
  logger.info(`🏷️  运行环境: ${process.env.NODE_ENV || 'development'}`);
  
  // 数据库连接状态
  if (process.env.MONGODB_URI) {
    logger.info(`💾 MongoDB: ${mongoose.connection.readyState === 1 ? '已连接' : '连接中'}`);
  }
  if (process.env.REDIS_URL) {
    logger.info('💾 Redis: 已配置');
  }
});

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    mongoose.connection.close();
    process.exit(0);
  });
});

module.exports = app;
