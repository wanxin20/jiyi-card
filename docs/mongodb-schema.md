# 记忆Card 交友小程序 MongoDB 数据库设计

## 概述

本文档详细描述了"记忆Card"交友小程序的 MongoDB 数据库设计，基于微信风格的界面和功能需求。

## 核心功能特性

- 用户管理与认证
- 标签系统
- 聊天与消息管理
- AI 代理人对话
- 名片交换
- 通讯录管理
- 知识库建立

## 数据库集合设计

### 1. users 集合 - 用户基础信息

```javascript
{
  _id: ObjectId("..."), // 用户唯一标识
  openId: "wx_openid_12345", // 微信小程序 openId
  unionId: "wx_unionid_67890", // 微信 unionId（可选）
  
  // 基础信息
  profile: {
    nickname: "张元英", // 昵称
    avatar: "https://example.com/avatar.jpg", // 头像URL
    gender: "female", // 性别：male/female/unknown
    age: 25, // 年龄
    location: {
      province: "广东",
      city: "深圳",
      district: "南山区"
    },
    bio: "可聊天，可玩游戏，可聊少", // 个人简介
    occupation: "UI设计", // 职业
    industry: "互联网", // 行业
  },
  
  // 标签系统
  tags: [
    {
      tagId: ObjectId("..."), // 标签ID
      name: "娱乐", // 标签名称
      color: "#FF6B6B", // 标签颜色
      isDefault: false // 是否为系统默认标签
    }
  ],
  
  // 认证信息
  verification: {
    isVerified: false, // 是否实名认证
    realName: "", // 真实姓名
    idNumber: "", // 身份证号（加密存储）
    verifiedAt: null, // 认证时间
    verificationDoc: "" // 认证文档URL
  },
  
  // 名片信息
  businessCard: {
    template: "template_1", // 名片模板
    company: "可画设计公司",
    position: "设计总监",
    phone: "001-12345678",
    email: "crisupport@canva.com",
    address: "深圳市南山区创业路2059号智慧楼",
    logo: "https://example.com/company_logo.jpg",
    customFields: [] // 自定义字段
  },
  
  // 隐私设置
  privacy: {
    allowSearch: true, // 允许被搜索
    showLocation: true, // 显示位置信息
    showBusinessCard: true // 允许交换名片
  },
  
  // AI 设置
  aiSettings: {
    knowledgeBaseId: ObjectId("..."), // 知识库ID
    presetQuestions: [ // 预设问题
      {
        question: "你的兴趣爱好是什么？",
        answer: "我喜欢设计、游戏和音乐"
      }
    ],
    aiPersonality: "friendly", // AI 性格设定
    autoReply: true // 是否开启自动回复
  },
  
  // 系统字段
  status: "active", // 账户状态：active/inactive/banned
  lastActiveAt: ISODate("2024-01-15T10:30:00Z"), // 最后活跃时间
  createdAt: ISODate("2024-01-01T08:00:00Z"), // 创建时间
  updatedAt: ISODate("2024-01-15T10:30:00Z") // 更新时间
}
```

### 2. tags 集合 - 标签系统

```javascript
{
  _id: ObjectId("..."), // 标签唯一标识
  name: "娱乐", // 标签名称
  category: "interest", // 标签分类：interest/skill/personality/location
  color: "#FF6B6B", // 标签颜色
  icon: "🎮", // 标签图标（emoji）
  isSystem: true, // 是否为系统标签
  isActive: true, // 是否启用
  usageCount: 1250, // 使用次数
  description: "喜欢娱乐活动的用户", // 标签描述
  createdBy: ObjectId("..."), // 创建者（用户自定义标签）
  createdAt: ISODate("2024-01-01T08:00:00Z"), // 创建时间
  updatedAt: ISODate("2024-01-15T10:30:00Z") // 更新时间
}
```

### 3. friendships 集合 - 好友关系

```javascript
{
  _id: ObjectId("..."), // 关系唯一标识
  userId: ObjectId("..."), // 用户A ID
  friendId: ObjectId("..."), // 用户B ID
  
  // 关系状态
  status: "accepted", // 关系状态：pending/accepted/blocked/deleted
  initiator: ObjectId("..."), // 发起者ID
  
  // 聊天设置
  chatSettings: {
    isPinned: false, // 是否置顶
    isHidden: false, // 是否隐藏
    muteUntil: null, // 免打扰到期时间
    lastReadMessageId: ObjectId("..."), // 最后已读消息ID
    unreadCount: 3 // 未读消息数量
  },
  
  // 标签备注
  remark: {
    nickname: "小英", // 备注昵称
    tags: [ObjectId("..."), ObjectId("...")], // 备注标签
    notes: "设计师朋友" // 备注信息
  },
  
  // 名片交换记录
  cardExchange: {
    isExchanged: true, // 是否已交换名片
    exchangedAt: ISODate("2024-01-10T14:20:00Z"), // 交换时间
    myCardVersion: 1, // 我的名片版本
    friendCardVersion: 1 // 好友名片版本
  },
  
  // 时间戳
  createdAt: ISODate("2024-01-01T08:00:00Z"), // 建立关系时间
  updatedAt: ISODate("2024-01-15T10:30:00Z"), // 最后更新时间
  acceptedAt: ISODate("2024-01-01T08:05:00Z") // 接受好友请求时间
}
```

### 4. conversations 集合 - 会话管理

```javascript
{
  _id: ObjectId("..."), // 会话唯一标识
  type: "private", // 会话类型：private/ai_agent
  
  // 会话参与者
  participants: [
    {
      userId: ObjectId("..."),
      role: "member", // 角色：member/ai_agent
      joinedAt: ISODate("2024-01-01T08:00:00Z"),
      leftAt: null
    }
  ],
  
  // 会话信息
  title: "", // 会话标题（群聊使用）
  avatar: "", // 会话头像
  
  // 最后一条消息
  lastMessage: {
    messageId: ObjectId("..."),
    content: "你好",
    type: "text",
    senderId: ObjectId("..."),
    sentAt: ISODate("2024-01-15T10:30:00Z")
  },
  
  // AI 代理设置（AI会话专用）
  aiAgent: {
    agentId: ObjectId("..."), // AI代理ID
    personality: "friendly", // AI性格
    context: "casual_chat" // 对话上下文
  },
  
  // 会话设置
  settings: {
    isArchived: false, // 是否归档
    isPinned: false, // 是否置顶
    muteUntil: null // 免打扰到期时间
  },
  
  // 时间戳
  createdAt: ISODate("2024-01-01T08:00:00Z"), // 创建时间
  updatedAt: ISODate("2024-01-15T10:30:00Z") // 最后更新时间
}
```

### 5. messages 集合 - 消息记录

```javascript
{
  _id: ObjectId("..."), // 消息唯一标识
  conversationId: ObjectId("..."), // 所属会话ID
  
  // 发送者信息
  senderId: ObjectId("..."), // 发送者ID
  senderType: "user", // 发送者类型：user/ai_agent/system
  
  // 消息内容
  content: {
    text: "你好，很高兴认识你！", // 文本内容
    type: "text", // 消息类型：text/image/business_card/system
    
    // 图片消息专用
    image: {
      url: "https://example.com/image.jpg",
      thumbnail: "https://example.com/thumb.jpg",
      width: 800,
      height: 600,
      size: 1024000 // 文件大小（字节）
    },
    
    // 名片消息专用
    businessCard: {
      userId: ObjectId("..."), // 名片所属用户
      snapshot: { // 名片快照（发送时的状态）
        company: "可画设计公司",
        position: "设计总监",
        phone: "001-12345678",
        email: "crisupport@canva.com"
      }
    },
    
    // 系统消息专用
    systemAction: {
      action: "card_exchange_request", // 系统动作类型
      data: {} // 相关数据
    }
  },
  
  // 消息状态
  status: "sent", // 消息状态：sending/sent/delivered/read/failed
  
  // 回复信息
  replyTo: {
    messageId: ObjectId("..."), // 回复的消息ID
    content: "原消息内容预览", // 被回复消息的内容预览
    senderId: ObjectId("...") // 被回复消息的发送者
  },
  
  // AI 相关（AI消息专用）
  aiMetadata: {
    confidence: 0.95, // AI回复的置信度
    model: "gpt-3.5-turbo", // 使用的AI模型
    tokens: 150, // 消耗的token数量
    responseTime: 1200 // 响应时间（毫秒）
  },
  
  // 时间戳
  sentAt: ISODate("2024-01-15T10:30:00Z"), // 发送时间
  deliveredAt: ISODate("2024-01-15T10:30:01Z"), // 送达时间
  readAt: ISODate("2024-01-15T10:31:00Z"), // 阅读时间
  
  // 系统字段
  isDeleted: false, // 是否已删除
  deletedAt: null, // 删除时间
  editedAt: null // 编辑时间
}
```

### 6. ai_knowledge_base 集合 - AI知识库

```javascript
{
  _id: ObjectId("..."), // 知识库唯一标识
  userId: ObjectId("..."), // 所属用户ID
  
  // 知识库信息
  name: "我的个人知识库", // 知识库名称
  description: "包含我的兴趣爱好、工作经历等信息", // 描述
  
  // 知识条目
  entries: [
    {
      id: ObjectId("..."),
      category: "personal_info", // 分类：personal_info/work/hobby/experience
      question: "你的兴趣爱好是什么？",
      answer: "我喜欢设计、游戏和音乐，特别是UI设计和手机游戏",
      keywords: ["设计", "游戏", "音乐", "UI", "兴趣"], // 关键词
      priority: 1, // 优先级：1-高，2-中，3-低
      isActive: true, // 是否启用
      createdAt: ISODate("2024-01-01T08:00:00Z"),
      updatedAt: ISODate("2024-01-15T10:30:00Z")
    }
  ],
  
  // 训练数据
  trainingData: {
    totalEntries: 25, // 总条目数
    lastTrainedAt: ISODate("2024-01-15T10:00:00Z"), // 最后训练时间
    version: 2 // 知识库版本
  },
  
  // 使用统计
  stats: {
    usageCount: 150, // 使用次数
    successRate: 0.85, // 成功回答率
    lastUsedAt: ISODate("2024-01-15T10:30:00Z") // 最后使用时间
  },
  
  // 时间戳
  createdAt: ISODate("2024-01-01T08:00:00Z"), // 创建时间
  updatedAt: ISODate("2024-01-15T10:30:00Z") // 更新时间
}
```

### 7. ai_chat_sessions 集合 - AI聊天会话

```javascript
{
  _id: ObjectId("..."), // 会话唯一标识
  userId: ObjectId("..."), // 用户ID
  targetUserId: ObjectId("..."), // 目标用户ID（代理聊天对象）
  
  // 会话信息
  sessionType: "proxy_chat", // 会话类型：proxy_chat/knowledge_qa
  status: "active", // 状态：active/paused/completed
  
  // AI 配置
  aiConfig: {
    personality: "friendly", // AI性格
    responseStyle: "casual", // 回复风格：casual/formal/humorous
    knowledgeBaseId: ObjectId("..."), // 使用的知识库
    maxTokens: 500, // 最大token数量
    temperature: 0.7 // 创造性参数
  },
  
  // 会话上下文
  context: {
    summary: "用户想了解对方的工作经历", // 会话摘要
    keyTopics: ["工作", "设计", "经历"], // 关键话题
    mood: "curious", // 当前情绪
    lastTopicShift: ISODate("2024-01-15T10:25:00Z") // 最后话题转换时间
  },
  
  // 统计信息
  stats: {
    messageCount: 15, // 消息总数
    avgResponseTime: 1500, // 平均响应时间（毫秒）
    userSatisfaction: 4.5, // 用户满意度（1-5分）
    topicsDiscussed: ["工作", "兴趣", "设计"] // 已讨论话题
  },
  
  // 时间戳
  startedAt: ISODate("2024-01-15T10:00:00Z"), // 开始时间
  lastActiveAt: ISODate("2024-01-15T10:30:00Z"), // 最后活跃时间
  endedAt: null // 结束时间
}
```

### 8. search_logs 集合 - 搜索记录

```javascript
{
  _id: ObjectId("..."), // 搜索记录唯一标识
  userId: ObjectId("..."), // 搜索用户ID
  
  // 搜索信息
  query: "设计师", // 搜索关键词
  searchType: "user", // 搜索类型：user/tag/message
  filters: {
    tags: [ObjectId("...")], // 标签筛选
    location: "深圳", // 地区筛选
    age: { min: 20, max: 30 }, // 年龄范围
    gender: "female" // 性别筛选
  },
  
  // 搜索结果
  results: {
    totalCount: 25, // 总结果数
    returnedCount: 10, // 返回结果数
    userIds: [ObjectId("..."), ObjectId("...")], // 结果用户ID列表
    executionTime: 150 // 执行时间（毫秒）
  },
  
  // 用户行为
  userActions: [
    {
      action: "view_profile", // 动作：view_profile/send_request/block
      targetId: ObjectId("..."), // 目标用户ID
      timestamp: ISODate("2024-01-15T10:31:00Z")
    }
  ],
  
  // 时间戳
  searchedAt: ISODate("2024-01-15T10:30:00Z"), // 搜索时间
  deviceInfo: {
    platform: "wechat_miniprogram", // 平台
    version: "1.0.0", // 应用版本
    device: "iPhone" // 设备类型
  }
}
```

### 9. notifications 集合 - 通知系统

```javascript
{
  _id: ObjectId("..."), // 通知唯一标识
  userId: ObjectId("..."), // 接收用户ID
  
  // 通知信息
  type: "friend_request", // 通知类型：friend_request/message/card_exchange/system
  title: "新的好友请求", // 通知标题
  content: "张元英 想要添加你为好友", // 通知内容
  
  // 相关数据
  relatedData: {
    fromUserId: ObjectId("..."), // 相关用户ID
    conversationId: ObjectId("..."), // 相关会话ID
    messageId: ObjectId("..."), // 相关消息ID
    actionType: "friend_request", // 动作类型
    actionData: {} // 动作相关数据
  },
  
  // 通知状态
  status: "unread", // 状态：unread/read/handled
  priority: "normal", // 优先级：low/normal/high/urgent
  
  // 展示设置
  display: {
    icon: "👋", // 通知图标
    color: "#007AFF", // 通知颜色
    sound: "default", // 通知声音
    badge: true // 是否显示角标
  },
  
  // 时间戳
  createdAt: ISODate("2024-01-15T10:30:00Z"), // 创建时间
  readAt: null, // 阅读时间
  expiredAt: ISODate("2024-01-22T10:30:00Z") // 过期时间
}
```

## 数据库索引建议

### 性能优化索引

```javascript
// users 集合索引
db.users.createIndex({ "openId": 1 }, { unique: true });
db.users.createIndex({ "profile.nickname": 1 });
db.users.createIndex({ "tags.name": 1 });
db.users.createIndex({ "profile.location.city": 1 });
db.users.createIndex({ "lastActiveAt": -1 });
db.users.createIndex({ "status": 1, "lastActiveAt": -1 });

// friendships 集合索引
db.friendships.createIndex({ "userId": 1, "friendId": 1 }, { unique: true });
db.friendships.createIndex({ "userId": 1, "status": 1 });
db.friendships.createIndex({ "friendId": 1, "status": 1 });
db.friendships.createIndex({ "userId": 1, "chatSettings.isPinned": -1, "updatedAt": -1 });

// conversations 集合索引
db.conversations.createIndex({ "participants.userId": 1 });
db.conversations.createIndex({ "type": 1, "updatedAt": -1 });
db.conversations.createIndex({ "lastMessage.sentAt": -1 });

// messages 集合索引
db.messages.createIndex({ "conversationId": 1, "sentAt": -1 });
db.messages.createIndex({ "senderId": 1, "sentAt": -1 });
db.messages.createIndex({ "content.type": 1, "sentAt": -1 });
db.messages.createIndex({ "status": 1, "sentAt": -1 });

// tags 集合索引
db.tags.createIndex({ "name": 1 }, { unique: true });
db.tags.createIndex({ "category": 1, "isActive": 1 });
db.tags.createIndex({ "usageCount": -1 });

// ai_knowledge_base 集合索引
db.ai_knowledge_base.createIndex({ "userId": 1 });
db.ai_knowledge_base.createIndex({ "entries.keywords": 1 });
db.ai_knowledge_base.createIndex({ "entries.category": 1 });

// search_logs 集合索引
db.search_logs.createIndex({ "userId": 1, "searchedAt": -1 });
db.search_logs.createIndex({ "query": 1, "searchType": 1 });
db.search_logs.createIndex({ "searchedAt": -1 });

// notifications 集合索引
db.notifications.createIndex({ "userId": 1, "status": 1, "createdAt": -1 });
db.notifications.createIndex({ "type": 1, "createdAt": -1 });
db.notifications.createIndex({ "expiredAt": 1 }, { expireAfterSeconds: 0 });
```

## 数据分片建议

对于大规模用户场景，建议按以下策略进行分片：

```javascript
// 用户相关集合按 userId 分片
sh.shardCollection("dating_app.users", { "_id": 1 });
sh.shardCollection("dating_app.friendships", { "userId": 1 });
sh.shardCollection("dating_app.ai_knowledge_base", { "userId": 1 });
sh.shardCollection("dating_app.notifications", { "userId": 1 });

// 会话和消息按会话ID分片
sh.shardCollection("dating_app.conversations", { "_id": 1 });
sh.shardCollection("dating_app.messages", { "conversationId": 1 });

// 搜索日志按时间分片
sh.shardCollection("dating_app.search_logs", { "searchedAt": 1 });
```

## 数据安全建议

### 1. 敏感数据加密
- 身份证号等个人敏感信息使用 AES 加密存储
- 手机号、邮箱等联系方式进行脱敏处理

### 2. 数据访问控制
- 实施基于角色的访问控制（RBAC）
- 用户只能访问自己的数据和已授权的好友数据

### 3. 数据备份策略
- 每日全量备份用户核心数据
- 实时备份消息和聊天记录
- 定期验证备份数据完整性

## 监控指标建议

### 1. 性能监控
- 查询响应时间
- 索引使用率
- 慢查询统计

### 2. 业务监控
- 活跃用户数
- 消息发送量
- AI 回复成功率
- 好友添加成功率

### 3. 资源监控
- 数据库连接数
- 存储空间使用率
- CPU 和内存使用率

## 数据迁移策略

### 版本升级迁移
```javascript
// 示例：添加新字段的迁移脚本
db.users.updateMany(
  { "aiSettings": { $exists: false } },
  {
    $set: {
      "aiSettings": {
        "knowledgeBaseId": null,
        "presetQuestions": [],
        "aiPersonality": "friendly",
        "autoReply": false
      }
    }
  }
);
```

## 总结

该数据库设计涵盖了交友卡片小程序的所有核心功能：

1. **用户管理**：完整的用户信息、认证、隐私设置
2. **社交功能**：好友关系、标签系统、名片交换
3. **通讯功能**：聊天会话、消息管理、通知系统
4. **AI 功能**：知识库、智能回复、代理聊天
5. **搜索功能**：用户搜索、标签搜索、搜索记录

数据库设计考虑了性能优化、数据安全、可扩展性等方面，能够支撑小程序的快速发展和用户增长。
