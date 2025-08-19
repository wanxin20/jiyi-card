# 记忆Card 交友小程序后端

基于 Node.js + Express.js + MongoDB 的记忆Card小程序后端API服务。

## 技术栈

- **运行环境**: Node.js 18+
- **Web框架**: Express.js
- **数据库**: MongoDB 6.0+
- **缓存**: Redis 7+
- **认证**: JWT + 微信小程序登录
- **实时通信**: Socket.io
- **文件处理**: Multer + Sharp
- **日志**: Winston
- **验证**: Joi

## 功能特性

### 核心功能
- 🔐 **用户认证**: 微信小程序登录、JWT令牌管理
- 👥 **好友管理**: 搜索用户、添加好友、通讯录管理
- 💬 **实时聊天**: 文字消息、图片分享、名片交换
- 🤖 **AI智能助手**: 知识库管理、智能回复
- 📋 **标签系统**: 个人标签、系统标签、标签搜索
- 📁 **文件上传**: 头像上传、聊天图片、认证文档
- 🔔 **实时通知**: Socket.io实时推送

### 界面功能支持
- **主界面**: 通讯录跳转、个人中心、标签系统、添加好友、聊天列表、置顶会话、搜索功能
- **通讯录界面**: 标签分类、好友搜索
- **聊天界面**: 文字图片消息、名片分享、AI代理聊天、查看资料、信息交换申请

## 项目结构

```
backend/
├── src/
│   ├── controllers/          # 控制器
│   │   ├── auth.controller.js
│   │   ├── user.controller.js
│   │   ├── tag.controller.js
│   │   └── upload.controller.js
│   ├── services/             # 业务逻辑层
│   │   ├── auth.service.js
│   │   ├── user.service.js
│   │   ├── tag.service.js
│   │   └── upload.service.js
│   ├── models/              # 数据模型
│   │   ├── User.js
│   │   ├── Friendship.js
│   │   ├── Conversation.js
│   │   ├── Message.js
│   │   ├── Tag.js
│   │   ├── AIKnowledgeBase.js
│   │   └── Notification.js
│   ├── middleware/          # 中间件
│   │   ├── auth.middleware.js
│   │   ├── validation.middleware.js
│   │   ├── rateLimit.middleware.js
│   │   └── error.middleware.js
│   ├── routes/              # 路由定义
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── tag.routes.js
│   │   └── upload.routes.js
│   ├── socket/              # Socket.io处理
│   │   └── chat.socket.js
│   ├── utils/               # 工具函数
│   │   ├── logger.js
│   │   └── encryption.js
│   ├── config/              # 配置文件
│   │   ├── database.js
│   │   ├── redis.js
│   │   └── wechat.js
│   └── app.js               # 应用入口
├── uploads/                 # 文件上传目录
├── logs/                    # 日志文件
├── package.json
└── README.md
```

## 安装与运行

### 1. 环境要求
- Node.js 18 或更高版本
- MongoDB 6.0 或更高版本
- Redis 7 或更高版本

### 2. 安装依赖
```bash
cd backend
npm install
```

### 3. 环境配置
复制 `env.example` 为 `.env` 并配置相关参数：

```env
# 基础配置
NODE_ENV=development
PORT=8000                    # 开发环境推荐使用8000端口，生产环境默认3000端口
EXTERNAL_PORT=8000           # Docker外部映射端口（可选，默认与PORT相同）

# 数据库配置
MONGODB_URI=mongodb://localhost:27017/jiyicard
REDIS_URL=redis://localhost:6379

# JWT配置
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d

# 微信小程序配置
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret

# 其他配置...
```

### 4. 初始化数据
```bash
# 创建系统标签等基础数据
npm run init-data
```

### 5. 启动服务
```bash
# 开发环境
npm run dev

# 生产环境
npm start

# 使用脚本启动（推荐）
./scripts/start.sh
```

## Docker 部署

### 1. 使用Docker Compose（推荐）
```bash
# 构建并启动所有服务
npm run docker:run

# 查看日志
npm run docker:logs

# 停止服务
npm run docker:stop
```

### 2. 单独构建
```bash
# 构建镜像
npm run docker:build

# 运行容器（开发环境使用8000端口）
docker run -d \
  --name jiyicard-backend \
  -p 8000:8000 \
  -e NODE_ENV=development \
  -e PORT=8000 \
  -e MONGODB_URI=mongodb://your-mongo:27017/jiyicard \
  -e REDIS_URL=redis://your-redis:6379 \
  jiyicard-backend

# 运行容器（生产环境使用3000端口）
docker run -d \
  --name jiyicard-backend \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e MONGODB_URI=mongodb://your-mongo:27017/jiyicard \
  -e REDIS_URL=redis://your-redis:6379 \
  jiyicard-backend
```

## API文档

### 认证模块
- `POST /api/v1/auth/login` - 微信小程序登录
- `POST /api/v1/auth/refresh` - 刷新访问令牌
- `POST /api/v1/auth/logout` - 退出登录
- `GET /api/v1/auth/me` - 获取当前用户信息

### 用户管理
- `GET /api/v1/users/profile` - 获取用户资料
- `PUT /api/v1/users/profile` - 更新用户资料
- `PUT /api/v1/users/business-card` - 更新名片信息
- `POST /api/v1/users/verification` - 提交实名认证
- `GET /api/v1/users/search` - 搜索用户

### 标签系统
- `GET /api/v1/tags/popular` - 获取热门标签
- `GET /api/v1/tags/system` - 获取系统标签
- `GET /api/v1/tags/search` - 搜索标签
- `POST /api/v1/tags` - 创建自定义标签

### 文件上传
- `POST /api/v1/upload/image` - 上传图片
- `POST /api/v1/upload/avatar` - 上传头像
- `POST /api/v1/upload/chat/image` - 上传聊天图片
- `POST /api/v1/upload/verification` - 上传认证文档

## Socket.io 事件

### 客户端发送事件
- `join_conversation` - 加入会话房间
- `send_message` - 发送消息
- `mark_messages_read` - 标记消息已读
- `typing_start/typing_stop` - 输入状态

### 服务端发送事件
- `new_message` - 新消息通知
- `messages_read` - 消息已读通知
- `user_typing` - 用户输入状态
- `friend_online_status` - 好友在线状态

## 数据库设计

主要数据模型：
- **User**: 用户基础信息、标签、认证、名片、AI设置
- **Friendship**: 好友关系、聊天设置、备注信息
- **Conversation**: 会话信息、参与者、最后消息
- **Message**: 消息内容、状态、回复信息
- **Tag**: 标签信息、分类、使用统计
- **AIKnowledgeBase**: AI知识库、问答条目
- **Notification**: 系统通知、好友请求

## 安全特性

- JWT访问令牌 + 刷新令牌机制
- 敏感数据加密存储
- 请求频率限制
- 输入验证和数据校验
- 文件上传安全检查
- Socket.io认证和权限控制

## 开发特性

- 完善的错误处理机制
- 结构化日志记录
- 请求验证中间件
- 异步错误捕获
- 代码模块化设计
- RESTful API规范

## 注意事项

1. 确保MongoDB和Redis服务正常运行
2. 配置正确的微信小程序AppID和AppSecret
3. 生产环境请使用强密码和加密配置
4. 定期备份数据库和清理日志文件
5. 监控服务器性能和错误日志

## 后续开发

基础框架已完成，还需要实现的功能：
- 好友管理API（搜索、添加、通讯录）
- 聊天消息API（发送消息、获取会话、置顶等）
- AI智能助手API（知识库、代理聊天）

可以根据前端需求继续开发这些API接口。
