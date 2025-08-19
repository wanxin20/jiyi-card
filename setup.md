# 记忆Card交友小程序 - 前后端集成配置指南

## 项目概述

本项目包含：
- 后端：Node.js + Express + MongoDB + Socket.io
- 前端：uni-app + Vue3
- 功能：用户认证、好友管理、实时聊天、AI助手、标签系统等

## 环境要求

### 后端要求
- Node.js 18+
- MongoDB 6.0+
- Redis 7+ (可选，用于缓存)

### 前端要求
- Node.js 16+
- HBuilderX 或 uni-app CLI

## 快速开始

### 1. 后端设置

```bash
# 进入后端目录
cd backend

# 安装依赖
npm install

# 复制环境配置文件
cp .env.example .env

# 编辑环境变量
vim .env
```

**重要环境变量配置：**
```bash
# 数据库
MONGODB_URI=mongodb://localhost:27017/jiyicard

# JWT密钥（请使用强密码）
JWT_SECRET=your_super_secret_jwt_key_here

# 微信小程序配置
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret

# 服务器端口
PORT=3000
```

```bash
# 初始化数据库数据
npm run init-data

# 启动开发服务器
npm run dev

# 或生产环境启动
npm start
```

### 2. 前端设置

```bash
# 进入前端目录
cd frontend

# 安装依赖
npm install

# 创建环境配置文件
echo 'VITE_BASE_URL=http://localhost:3000' > .env
echo 'VITE_SOCKET_URL=ws://localhost:3000' >> .env

# 启动开发服务器（微信小程序）
npm run dev:mp-weixin

# 或启动H5开发服务器
npm run dev:h5
```

### 3. 数据库设置

```bash
# 启动MongoDB（如果使用Docker）
docker run -d --name jiyicard-mongo \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  mongo:6.0

# 启动Redis（可选）
docker run -d --name jiyicard-redis \
  -p 6379:6379 \
  redis:7-alpine
```

## API 接口文档

### 认证接口

#### 微信登录
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "code": "微信登录code",
  "userInfo": {
    "nickName": "用户昵称",
    "avatarUrl": "头像URL",
    "gender": 1,
    "city": "城市",
    "province": "省份"
  }
}
```

响应：
```json
{
  "code": 200,
  "message": "登录成功",
  "data": {
    "user": {
      "id": "用户ID",
      "profile": {...},
      "isNewUser": true
    },
    "accessToken": "JWT令牌",
    "expiresIn": "7d"
  }
}
```

### 用户管理接口

#### 获取用户资料
```http
GET /api/v1/users/profile
Authorization: Bearer <token>
```

#### 更新用户资料
```http
PUT /api/v1/users/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "profile": {
    "nickname": "新昵称",
    "bio": "个人简介",
    "age": 25,
    "occupation": "职业"
  },
  "tags": [
    {
      "name": "设计师",
      "color": "#FF6B6B"
    }
  ]
}
```

### 好友管理接口

#### 搜索用户
```http
GET /api/v1/friends/search?keyword=关键词&tags=标签1,标签2&page=1&limit=20
Authorization: Bearer <token>
```

#### 发送好友请求
```http
POST /api/v1/friends/requests
Authorization: Bearer <token>
Content-Type: application/json

{
  "targetUserId": "目标用户ID",
  "message": "验证消息"
}
```

### 聊天接口

#### 获取会话列表
```http
GET /api/v1/conversations?page=1&limit=20
Authorization: Bearer <token>
```

#### 发送消息
```http
POST /api/v1/conversations/:conversationId/messages
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "text",
  "content": {
    "text": "消息内容"
  }
}
```

## Socket.io 实时通信

### 连接认证
```javascript
const socket = io('ws://localhost:3000', {
  auth: {
    token: 'JWT_TOKEN'
  }
});
```

### 主要事件

#### 客户端发送
- `join_conversation` - 加入会话
- `send_message` - 发送消息
- `typing` - 输入状态
- `mark_read` - 标记已读

#### 服务端推送
- `new_message` - 新消息
- `message_status` - 消息状态更新
- `friend_request` - 好友请求
- `user_online` - 用户在线状态

## 前端集成说明

### 1. API 调用

所有API调用都通过 `src/api/index.js` 统一管理：

```javascript
import { login, getUserProfile } from '@/api/index.js'

// 登录
const result = await login({
  code: 'wx_code',
  userInfo: {...}
})

// 获取用户资料
const profile = await getUserProfile()
```

### 2. 认证管理

使用 `src/store/auth.js` 管理用户状态：

```javascript
import { authStore } from '@/store/auth.js'

// 检查登录状态
if (authStore.checkLoginStatus()) {
  // 已登录
}

// 微信登录
await authStore.wechatLogin()

// 退出登录
authStore.logout()
```

### 3. Socket 集成

使用 `src/utils/socket.js` 管理实时通信：

```javascript
import { socketStore, chatSocketMixin } from '@/utils/socket.js'

// 初始化Socket
socketStore.init()

// 在聊天页面使用mixin
export default {
  mixins: [chatSocketMixin],
  // ...
}
```

## 部署指南

### 1. 后端部署

```bash
# 使用Docker Compose
cd backend
docker-compose up -d

# 或使用PM2
npm install -g pm2
pm2 start src/app.js --name jiyicard-backend
```

### 2. 前端部署

```bash
# 构建小程序
npm run build:mp-weixin

# 构建H5
npm run build:h5

# 构建App
npm run build:app
```

### 3. 域名和HTTPS

- 后端需要配置HTTPS证书
- 微信小程序要求使用HTTPS
- 配置CORS允许前端域名

## 常见问题

### 1. 微信登录失败
- 检查WECHAT_APP_ID和WECHAT_APP_SECRET配置
- 确保微信小程序已配置服务器域名

### 2. Socket连接失败
- 检查CORS配置
- 确保JWT令牌有效
- 检查防火墙设置

### 3. 数据库连接问题
- 检查MongoDB服务状态
- 验证MONGODB_URI配置
- 检查数据库用户权限

### 4. 文件上传问题
- 配置对象存储服务（OSS/COS）
- 检查上传权限和CORS

## 开发调试

### 后端调试
```bash
# 查看实时日志
npm run dev

# 查看PM2日志
pm2 logs jiyicard-backend

# 测试API
bash test_api.sh
```

### 前端调试
```bash
# 在微信开发者工具中打开 dist/dev/mp-weixin
# 或在浏览器中打开 http://localhost:5173
```

## 安全建议

1. **JWT密钥**：使用至少32位的随机字符串
2. **数据库**：配置访问控制和备份策略
3. **HTTPS**：生产环境必须使用HTTPS
4. **敏感信息**：不要在代码中硬编码密钥
5. **输入验证**：严格验证所有用户输入
6. **限流**：配置API访问频率限制

## 技术支持

如有问题，请检查：
1. 环境变量配置是否正确
2. 数据库和Redis服务是否正常
3. 网络连接是否正常
4. 查看服务器日志获取详细错误信息

更多技术细节请参考：
- 后端开发文档：`docs/backend-development-guide.md`
- 数据库设计文档：`docs/mongodb-schema.md`
