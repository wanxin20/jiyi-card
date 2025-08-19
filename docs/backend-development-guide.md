# 记忆Card 交友小程序后端开发文档

## 项目概述

基于 **uni-app + 微信小程序** 前端技术栈的"记忆Card"交友小程序后端开发指南。本文档提供完整的后端架构设计、API 接口规范、开发部署指南。

## 技术栈选型

### 技术栈

```yaml
运行环境: Node.js 18+
Web框架: Express.js / Koa.js
数据库: MongoDB 6.0+
缓存: Redis 7+
文件存储: 腾讯云COS
AI服务: OpenAI API 
实时通信: Socket.io
认证: JWT + 微信小程序登录
日志: Winston
监控: PM2 +
容器化: Docker + Docker Compose
```

### 项目结构

```
backend/
├── src/
│   ├── controllers/          # 控制器
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── friend.controller.js
│   │   ├── chat.controller.js
│   │   ├── ai.controller.js
│   │   └── upload.controller.js
│   ├── services/             # 业务逻辑层
│   │   ├── auth.service.js
│   │   ├── user.service.js
│   │   ├── friend.service.js
│   │   ├── chat.service.js
│   │   ├── ai.service.js
│   │   └── upload.service.js
│   ├── models/              # 数据模型
│   │   ├── User.js
│   │   ├── Friendship.js
│   │   ├── Conversation.js
│   │   ├── Message.js
│   │   ├── Tag.js
│   │   └── AIKnowledgeBase.js
│   ├── middleware/          # 中间件
│   │   ├── auth.middleware.js
│   │   ├── validation.middleware.js
│   │   ├── rateLimit.middleware.js
│   │   └── error.middleware.js
│   ├── routes/              # 路由定义
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── friend.routes.js
│   │   ├── chat.routes.js
│   │   └── ai.routes.js
│   ├── utils/               # 工具函数
│   │   ├── logger.js
│   │   ├── validator.js
│   │   ├── encryption.js
│   │   └── wechat.js
│   ├── config/              # 配置文件
│   │   ├── database.js
│   │   ├── redis.js
│   │   ├── wechat.js
│   │   └── ai.js
│   ├── socket/              # Socket.io 处理
│   │   ├── chat.socket.js
│   │   └── notification.socket.js
│   └── app.js               # 应用入口
├── tests/                   # 测试文件
├── docs/                    # API文档
├── scripts/                 # 脚本文件
├── docker/                  # Docker配置
├── package.json
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## API 接口设计

### 基础规范

#### 请求格式
```http
POST /api/v1/auth/login
Content-Type: application/json
Authorization: Bearer <jwt_token>

{
  "code": "微信登录code",
  "userInfo": {
    "nickName": "用户昵称",
    "avatarUrl": "头像地址"
  }
}
```

#### 响应格式
```json
{
  "code": 200,
  "message": "success",
  "data": {
    "user": {
      "id": "用户ID",
      "nickname": "昵称"
    },
    "token": "JWT令牌"
  },
  "timestamp": 1704067200000
}
```

#### 错误码规范
```javascript
const ERROR_CODES = {
  SUCCESS: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 422,
  RATE_LIMIT: 429,
  INTERNAL_SERVER_ERROR: 500,
  
  // 业务错误码
  USER_NOT_FOUND: 10001,
  FRIEND_REQUEST_EXISTS: 10002,
  CHAT_NOT_ALLOWED: 10003,
  AI_SERVICE_ERROR: 10004,
  UPLOAD_FAILED: 10005
};
```

### 1. 认证授权模块

#### 微信小程序登录
```http
POST /api/v1/auth/login
```

**请求参数:**
```json
{
  "code": "微信登录临时凭证",
  "userInfo": {
    "nickName": "用户昵称",
    "avatarUrl": "头像URL",
    "gender": 1,
    "city": "城市",
    "province": "省份",
    "country": "国家"
  }
}
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "token": "JWT令牌",
    "user": {
      "id": "用户ID",
      "openId": "微信openId",
      "profile": {
        "nickname": "昵称",
        "avatar": "头像",
        "isNewUser": true
      }
    }
  }
}
```

#### 刷新Token
```http
POST /api/v1/auth/refresh
Authorization: Bearer <refresh_token>
```

#### 退出登录
```http
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
```

### 2. 用户管理模块

#### 获取用户信息
```http
GET /api/v1/users/profile
Authorization: Bearer <token>
```

#### 更新用户信息
```http
PUT /api/v1/users/profile
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "profile": {
    "nickname": "新昵称",
    "bio": "个人简介",
    "age": 25,
    "occupation": "职业",
    "location": {
      "province": "广东",
      "city": "深圳"
    }
  },
  "tags": [
    {
      "name": "设计师",
      "color": "#FF6B6B"
    }
  ]
}
```

#### 设置名片信息
```http
PUT /api/v1/users/business-card
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "template": "template_1",
  "company": "公司名称",
  "position": "职位",
  "phone": "联系电话",
  "email": "邮箱",
  "address": "地址"
}
```

#### 实名认证
```http
POST /api/v1/users/verification
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "realName": "真实姓名",
  "idNumber": "身份证号",
  "idCardFront": "身份证正面照片URL",
  "idCardBack": "身份证背面照片URL"
}
```

### 3. 好友管理模块

#### 搜索用户
```http
GET /api/v1/friends/search?keyword=关键词&tags=标签1,标签2&page=1&limit=20
Authorization: Bearer <token>
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "users": [
      {
        "id": "用户ID",
        "profile": {
          "nickname": "昵称",
          "avatar": "头像",
          "age": 25,
          "bio": "简介"
        },
        "tags": [
          {
            "name": "设计师",
            "color": "#FF6B6B"
          }
        ],
        "location": {
          "city": "深圳"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "hasMore": true
    }
  }
}
```

#### 发送好友请求
```http
POST /api/v1/friends/request
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "targetUserId": "目标用户ID",
  "message": "验证消息"
}
```

#### 处理好友请求
```http
PUT /api/v1/friends/request/:requestId
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "action": "accept", // accept/reject
  "message": "回复消息"
}
```

#### 获取好友列表
```http
GET /api/v1/friends?tag=标签&page=1&limit=50
Authorization: Bearer <token>
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "friends": [
      {
        "friendshipId": "好友关系ID",
        "friend": {
          "id": "好友ID",
          "profile": {
            "nickname": "昵称",
            "avatar": "头像"
          }
        },
        "remark": {
          "nickname": "备注昵称",
          "tags": ["设计师"]
        },
        "lastMessage": {
          "content": "最后一条消息",
          "type": "text",
          "sentAt": "2024-01-15T10:30:00Z"
        },
        "unreadCount": 3,
        "isPinned": false
      }
    ]
  }
}
```

#### 更新好友备注
```http
PUT /api/v1/friends/:friendshipId/remark
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "nickname": "备注昵称",
  "tags": ["标签1", "标签2"],
  "notes": "备注信息"
}
```

### 4. 聊天消息模块

#### 获取会话列表
```http
GET /api/v1/conversations?page=1&limit=20
Authorization: Bearer <token>
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "conversations": [
      {
        "id": "会话ID",
        "type": "private",
        "title": "张元英",
        "avatar": "头像URL",
        "lastMessage": {
          "content": "你好",
          "type": "text",
          "senderId": "发送者ID",
          "sentAt": "2024-01-15T10:30:00Z"
        },
        "unreadCount": 2,
        "isPinned": false,
        "updatedAt": "2024-01-15T10:30:00Z"
      }
    ]
  }
}
```

#### 获取聊天记录
```http
GET /api/v1/conversations/:conversationId/messages?page=1&limit=30
Authorization: Bearer <token>
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "messages": [
      {
        "id": "消息ID",
        "conversationId": "会话ID",
        "senderId": "发送者ID",
        "content": {
          "text": "消息内容",
          "type": "text"
        },
        "status": "sent",
        "sentAt": "2024-01-15T10:30:00Z",
        "readAt": null
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 30,
      "hasMore": true
    }
  }
}
```

#### 发送消息
```http
POST /api/v1/conversations/:conversationId/messages
Authorization: Bearer <token>
```

**文本消息请求:**
```json
{
  "type": "text",
  "content": {
    "text": "你好，很高兴认识你！"
  }
}
```

**图片消息请求:**
```json
{
  "type": "image",
  "content": {
    "image": {
      "url": "图片URL",
      "thumbnail": "缩略图URL",
      "width": 800,
      "height": 600
    }
  }
}
```

**名片消息请求:**
```json
{
  "type": "business_card",
  "content": {
    "businessCard": {
      "userId": "名片所属用户ID"
    }
  }
}
```

#### 标记消息已读
```http
PUT /api/v1/conversations/:conversationId/read
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "messageId": "最后已读消息ID"
}
```

#### 置顶/取消置顶会话
```http
PUT /api/v1/conversations/:conversationId/pin
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "isPinned": true
}
```

#### 隐藏会话
```http
PUT /api/v1/conversations/:conversationId/hide
Authorization: Bearer <token>
```

### 5. AI 智能助手模块

#### 创建知识库
```http
POST /api/v1/ai/knowledge-base
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "name": "我的知识库",
  "description": "个人信息知识库",
  "entries": [
    {
      "category": "personal_info",
      "question": "你的兴趣爱好是什么？",
      "answer": "我喜欢设计、游戏和音乐",
      "keywords": ["设计", "游戏", "音乐"],
      "priority": 1
    }
  ]
}
```

#### 更新知识库
```http
PUT /api/v1/ai/knowledge-base/:knowledgeBaseId
Authorization: Bearer <token>
```

#### 获取知识库
```http
GET /api/v1/ai/knowledge-base
Authorization: Bearer <token>
```

#### 设置预设问题
```http
PUT /api/v1/ai/preset-questions
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "questions": [
    {
      "question": "你的工作是什么？",
      "answer": "我是一名UI设计师"
    }
  ]
}
```

#### AI 代理聊天
```http
POST /api/v1/ai/chat
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "targetUserId": "目标用户ID",
  "message": "用户输入的消息",
  "context": {
    "previousMessages": [
      {
        "role": "user",
        "content": "你好"
      }
    ]
  }
}
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "response": "AI生成的回复",
    "confidence": 0.95,
    "suggestions": [
      "继续询问工作相关问题",
      "了解对方的兴趣爱好"
    ]
  }
}
```

### 6. 文件上传模块

#### 上传图片
```http
POST /api/v1/upload/image
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**请求参数:**
```
file: 图片文件
type: 类型 (avatar/chat/card/verification)
```

**响应数据:**
```json
{
  "code": 200,
  "data": {
    "url": "https://example.com/image.jpg",
    "thumbnail": "https://example.com/thumb.jpg",
    "size": 1024000,
    "width": 800,
    "height": 600
  }
}
```

### 7. 标签系统模块

#### 获取系统标签
```http
GET /api/v1/tags?category=interest&page=1&limit=50
Authorization: Bearer <token>
```

#### 创建自定义标签
```http
POST /api/v1/tags
Authorization: Bearer <token>
```

**请求参数:**
```json
{
  "name": "自定义标签",
  "category": "skill",
  "color": "#FF6B6B",
  "icon": "🎨"
}
```

### 8. 通知系统模块

#### 获取通知列表
```http
GET /api/v1/notifications?type=friend_request&page=1&limit=20
Authorization: Bearer <token>
```

#### 标记通知已读
```http
PUT /api/v1/notifications/:notificationId/read
Authorization: Bearer <token>
```

## Socket.io 实时通信

### 连接认证
```javascript
// 客户端连接
const socket = io('wss://api.example.com', {
  auth: {
    token: 'JWT_TOKEN'
  }
});

// 服务端认证
socket.use((socket, next) => {
  const token = socket.handshake.auth.token;
  // 验证JWT Token
  if (isValidToken(token)) {
    socket.userId = getUserIdFromToken(token);
    next();
  } else {
    next(new Error('Authentication error'));
  }
});
```

### 实时消息推送
```javascript
// 1. 加入聊天房间
socket.emit('join_conversation', {
  conversationId: 'conversation_id'
});

// 2. 监听新消息
socket.on('new_message', (data) => {
  console.log('收到新消息:', data);
});

// 3. 发送消息
socket.emit('send_message', {
  conversationId: 'conversation_id',
  type: 'text',
  content: {
    text: '消息内容'
  }
});

// 4. 消息状态更新
socket.on('message_status', (data) => {
  // data: { messageId, status: 'sent/delivered/read' }
});

// 5. 好友请求通知
socket.on('friend_request', (data) => {
  // data: { fromUser, message }
});

// 6. 在线状态
socket.on('user_online', (data) => {
  // data: { userId, isOnline }
});
```

## 数据库操作示例

### 用户模型 (Mongoose)
```javascript
// models/User.js
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  openId: { type: String, required: true, unique: true },
  unionId: String,
  
  profile: {
    nickname: { type: String, required: true },
    avatar: String,
    gender: { type: String, enum: ['male', 'female', 'unknown'] },
    age: Number,
    location: {
      province: String,
      city: String,
      district: String
    },
    bio: String,
    occupation: String,
    industry: String
  },
  
  tags: [{
    tagId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tag' },
    name: String,
    color: String,
    isDefault: Boolean
  }],
  
  verification: {
    isVerified: { type: Boolean, default: false },
    realName: String,
    idNumber: String, // 加密存储
    verifiedAt: Date,
    verificationDoc: String
  },
  
  businessCard: {
    template: { type: String, default: 'template_1' },
    company: String,
    position: String,
    phone: String,
    email: String,
    address: String,
    logo: String,
    customFields: [mongoose.Schema.Types.Mixed]
  },
  
  privacy: {
    allowSearch: { type: Boolean, default: true },
    showLocation: { type: Boolean, default: true },
    showBusinessCard: { type: Boolean, default: true }
  },
  
  aiSettings: {
    knowledgeBaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIKnowledgeBase' },
    presetQuestions: [{
      question: String,
      answer: String
    }],
    aiPersonality: { type: String, default: 'friendly' },
    autoReply: { type: Boolean, default: true }
  },
  
  status: { type: String, enum: ['active', 'inactive', 'banned'], default: 'active' },
  lastActiveAt: { type: Date, default: Date.now },
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 索引
userSchema.index({ openId: 1 });
userSchema.index({ 'profile.nickname': 1 });
userSchema.index({ 'tags.name': 1 });
userSchema.index({ 'profile.location.city': 1 });
userSchema.index({ lastActiveAt: -1 });

module.exports = mongoose.model('User', userSchema);
```

### 好友关系服务
```javascript
// services/friend.service.js
class FriendService {
  // 搜索用户
  async searchUsers(userId, { keyword, tags, location, page = 1, limit = 20 }) {
    const query = {
      _id: { $ne: userId }, // 排除自己
      status: 'active'
    };
    
    if (keyword) {
      query.$or = [
        { 'profile.nickname': new RegExp(keyword, 'i') },
        { 'tags.name': new RegExp(keyword, 'i') }
      ];
    }
    
    if (tags && tags.length > 0) {
      query['tags.name'] = { $in: tags };
    }
    
    if (location) {
      query['profile.location.city'] = location;
    }
    
    const users = await User.find(query)
      .select('profile tags')
      .limit(limit)
      .skip((page - 1) * limit)
      .sort({ lastActiveAt: -1 });
    
    const total = await User.countDocuments(query);
    
    return {
      users,
      pagination: {
        page,
        limit,
        total,
        hasMore: total > page * limit
      }
    };
  }
  
  // 发送好友请求
  async sendFriendRequest(userId, targetUserId, message) {
    // 检查是否已经是好友
    const existingFriendship = await Friendship.findOne({
      $or: [
        { userId, friendId: targetUserId },
        { userId: targetUserId, friendId: userId }
      ]
    });
    
    if (existingFriendship) {
      throw new Error('Friend relationship already exists');
    }
    
    // 创建好友关系记录
    const friendship = new Friendship({
      userId,
      friendId: targetUserId,
      status: 'pending',
      initiator: userId
    });
    
    await friendship.save();
    
    // 发送通知
    await NotificationService.create(targetUserId, {
      type: 'friend_request',
      title: '新的好友请求',
      content: message,
      relatedData: {
        fromUserId: userId,
        friendshipId: friendship._id
      }
    });
    
    return friendship;
  }
}
```

## 中间件实现

### JWT 认证中间件
```javascript
// middleware/auth.middleware.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        code: 401,
        message: 'Access token required'
      });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-verification.idNumber');
    
    if (!user || user.status !== 'active') {
      return res.status(401).json({
        code: 401,
        message: 'Invalid or expired token'
      });
    }
    
    req.user = user;
    req.userId = user._id;
    next();
  } catch (error) {
    res.status(401).json({
      code: 401,
      message: 'Invalid token'
    });
  }
};

module.exports = authMiddleware;
```

### 请求限流中间件
```javascript
// middleware/rateLimit.middleware.js
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('ioredis');

const redis = new Redis(process.env.REDIS_URL);

// 通用限流
const generalLimiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 最多100个请求
  message: {
    code: 429,
    message: 'Too many requests, please try again later'
  }
});

// 登录限流
const loginLimiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
  windowMs: 15 * 60 * 1000,
  max: 5, // 15分钟内最多5次登录尝试
  skipSuccessfulRequests: true
});

// 发送消息限流
const messageLimiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
  windowMs: 60 * 1000, // 1分钟
  max: 30, // 1分钟最多30条消息
  keyGenerator: (req) => `msg_${req.userId}`
});

module.exports = {
  generalLimiter,
  loginLimiter,
  messageLimiter
};
```

## 部署配置

### Docker 配置
```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

# 安装依赖
COPY package*.json ./
RUN npm ci --only=production

# 复制源码
COPY src/ ./src/
COPY scripts/ ./scripts/

# 创建非root用户
RUN addgroup -g 1001 -S nodejs
RUN adduser -S node -u 1001
USER node

EXPOSE 3000

CMD ["node", "src/app.js"]
```

### Docker Compose 配置
```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    container_name: jycard-backend
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/jycard
      - REDIS_URL=redis://redis:6379
      - JWT_SECRET=${JWT_SECRET}
      - WECHAT_APP_ID=${WECHAT_APP_ID}
      - WECHAT_APP_SECRET=${WECHAT_APP_SECRET}
    depends_on:
      - mongo
      - redis
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped

  mongo:
    image: mongo:6.0
    container_name: jycard-mongo
    ports:
      - "27017:27017"
    environment:
      - MONGO_INITDB_ROOT_USERNAME=${MONGO_ROOT_USER}
      - MONGO_INITDB_ROOT_PASSWORD=${MONGO_ROOT_PASSWORD}
      - MONGO_INITDB_DATABASE=jycard
    volumes:
      - mongo_data:/data/db
      - ./scripts/init-mongo.js:/docker-entrypoint-initdb.d/init-mongo.js:ro
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: jycard-redis
    ports:
      - "6379:6379"
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: jycard-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
    depends_on:
      - app
    restart: unless-stopped

volumes:
  mongo_data:
  redis_data:
```

### 环境变量配置
```bash
# .env
NODE_ENV=production

# 数据库配置
MONGODB_URI=mongodb://localhost:27017/jycard
MONGO_ROOT_USER=admin
MONGO_ROOT_PASSWORD=your_secure_password

# Redis配置
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your_redis_password

# JWT配置
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
REFRESH_TOKEN_EXPIRES_IN=30d

# 微信小程序配置
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret

# 文件存储配置
OSS_ACCESS_KEY_ID=your_oss_access_key
OSS_ACCESS_KEY_SECRET=your_oss_secret
OSS_BUCKET=your_bucket_name
OSS_REGION=oss-cn-hangzhou

# AI服务配置
OPENAI_API_KEY=your_openai_api_key
OPENAI_BASE_URL=https://api.openai.com/v1

# 日志配置
LOG_LEVEL=info
LOG_FILE_PATH=./logs/app.log
```

## 性能优化建议

### 1. 数据库优化
```javascript
// 连接池配置
mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  family: 4
});

// 查询优化
// 使用索引
db.users.createIndex({ "profile.nickname": "text", "tags.name": "text" });

// 分页优化
const users = await User.aggregate([
  { $match: query },
  { $sort: { lastActiveAt: -1 } },
  { $skip: (page - 1) * limit },
  { $limit: limit },
  {
    $lookup: {
      from: 'friendships',
      localField: '_id',
      foreignField: 'friendId',
      as: 'friendship'
    }
  }
]);
```

### 2. 缓存策略
```javascript
// Redis缓存
const Redis = require('ioredis');
const redis = new Redis(process.env.REDIS_URL);

// 用户信息缓存
const getUserFromCache = async (userId) => {
  const cached = await redis.get(`user:${userId}`);
  if (cached) {
    return JSON.parse(cached);
  }
  
  const user = await User.findById(userId);
  if (user) {
    await redis.setex(`user:${userId}`, 3600, JSON.stringify(user)); // 1小时缓存
  }
  
  return user;
};

// 热门标签缓存
const getPopularTags = async () => {
  const cached = await redis.get('popular_tags');
  if (cached) {
    return JSON.parse(cached);
  }
  
  const tags = await Tag.find({ isSystem: true })
    .sort({ usageCount: -1 })
    .limit(20);
  
  await redis.setex('popular_tags', 1800, JSON.stringify(tags)); // 30分钟缓存
  return tags;
};
```

### 3. 消息队列
```javascript
// 使用Bull队列处理异步任务
const Queue = require('bull');
const emailQueue = new Queue('email processing', process.env.REDIS_URL);

// 处理好友请求通知
emailQueue.process('friend-request', async (job) => {
  const { userId, friendId, message } = job.data;
  
  // 发送推送通知
  await NotificationService.sendPush(userId, {
    title: '新的好友请求',
    body: message
  });
  
  // 发送邮件通知（如果开启）
  const user = await User.findById(userId);
  if (user.profile.email) {
    await EmailService.sendFriendRequest(user.profile.email, message);
  }
});

// 添加任务到队列
const sendFriendRequestNotification = (userId, friendId, message) => {
  emailQueue.add('friend-request', { userId, friendId, message }, {
    delay: 1000, // 延迟1秒发送
    attempts: 3, // 重试3次
    backoff: 'exponential'
  });
};
```

## 监控与日志

### 1. 日志配置
```javascript
// utils/logger.js
const winston = require('winston');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'jycard-backend' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

module.exports = logger;
```

### 2. 性能监控
```javascript
// middleware/metrics.middleware.js
const prometheus = require('prom-client');

// 创建指标
const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status']
});

const httpRequestTotal = new prometheus.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status']
});

const metricsMiddleware = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route?.path || req.path;
    
    httpRequestDuration
      .labels(req.method, route, res.statusCode)
      .observe(duration);
    
    httpRequestTotal
      .labels(req.method, route, res.statusCode)
      .inc();
  });
  
  next();
};

module.exports = metricsMiddleware;
```

## 安全措施

### 1. 数据加密
```javascript
// utils/encryption.js
const crypto = require('crypto');

const algorithm = 'aes-256-gcm';
const secretKey = crypto.scryptSync(process.env.ENCRYPTION_PASSWORD, 'salt', 32);

const encrypt = (text) => {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipher(algorithm, secretKey, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
};

const decrypt = (encryptedData) => {
  const { encrypted, iv, authTag } = encryptedData;
  const decipher = crypto.createDecipher(algorithm, secretKey, Buffer.from(iv, 'hex'));
  
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
};

module.exports = { encrypt, decrypt };
```

### 2. 输入验证
```javascript
// middleware/validation.middleware.js
const Joi = require('joi');

const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) {
      return res.status(422).json({
        code: 422,
        message: 'Validation error',
        errors: error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }))
      });
    }
    next();
  };
};

// 用户注册验证
const userRegistrationSchema = Joi.object({
  code: Joi.string().required(),
  userInfo: Joi.object({
    nickName: Joi.string().min(1).max(20).required(),
    avatarUrl: Joi.string().uri().optional(),
    gender: Joi.number().valid(0, 1, 2).optional()
  }).required()
});

module.exports = { validateRequest, userRegistrationSchema };
```

## 测试策略

### 1. 单元测试
```javascript
// tests/services/user.service.test.js
const UserService = require('../../src/services/user.service');
const User = require('../../src/models/User');

describe('UserService', () => {
  beforeEach(async () => {
    await User.deleteMany({});
  });
  
  describe('createUser', () => {
    it('should create a new user successfully', async () => {
      const userData = {
        openId: 'test_openid',
        profile: {
          nickname: 'Test User',
          avatar: 'http://example.com/avatar.jpg'
        }
      };
      
      const user = await UserService.createUser(userData);
      
      expect(user).toBeDefined();
      expect(user.openId).toBe(userData.openId);
      expect(user.profile.nickname).toBe(userData.profile.nickname);
    });
  });
});
```

### 2. 集成测试
```javascript
// tests/integration/auth.test.js
const request = require('supertest');
const app = require('../../src/app');

describe('Auth Endpoints', () => {
  describe('POST /api/v1/auth/login', () => {
    it('should login with valid wechat code', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          code: 'valid_wechat_code',
          userInfo: {
            nickName: 'Test User',
            avatarUrl: 'http://example.com/avatar.jpg'
          }
        });
      
      expect(response.status).toBe(200);
      expect(response.body.data.token).toBeDefined();
      expect(response.body.data.user).toBeDefined();
    });
  });
});
```

## 开发工具推荐

### 1. 开发环境
```json
{
  "recommendations": [
    "ms-vscode.vscode-json",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-typescript-next",
    "formulahendry.auto-rename-tag",
    "esbenp.prettier-vscode",
    "ms-vscode.vscode-eslint"
  ]
}
```

### 2. 调试配置
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Launch Program",
      "program": "${workspaceFolder}/src/app.js",
      "request": "launch",
      "skipFiles": ["<node_internals>/**"],
      "type": "node",
      "env": {
        "NODE_ENV": "development"
      }
    }
  ]
}
```

## 总结

本后端开发文档提供了完整的技术架构、API设计、数据库操作、部署配置等内容，基于你的uni-app前端项目和MongoDB数据库设计，能够快速搭建起"记忆Card"交友小程序的后端服务。

主要特点：
- 🔒 **安全可靠**: JWT认证、数据加密、输入验证
- 🚀 **高性能**: Redis缓存、数据库优化、消息队列
- 📱 **移动优先**: 针对小程序场景优化的API设计
- 🤖 **AI集成**: 智能聊天、知识库管理
- 📊 **监控完善**: 日志记录、性能指标、错误追踪
- 🔧 **易于部署**: Docker容器化、环境配置

建议按照以下顺序进行开发：
1. 搭建基础框架和数据库连接
2. 实现用户认证和基础API
3. 开发聊天和好友功能
4. 集成AI智能助手
5. 完善监控和部署配置

有任何问题或需要进一步的技术细节，随时可以咨询！
