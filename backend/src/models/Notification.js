const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  
  // 通知信息
  type: { 
    type: String, 
    enum: ['friend_request', 'message', 'card_exchange', 'system', 'ai_chat'], 
    required: true 
  },
  title: { 
    type: String, 
    required: true 
  },
  content: String,
  
  // 相关数据
  relatedData: {
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation' },
    messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    friendRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'FriendRequest' },
    actionType: String,
    actionData: mongoose.Schema.Types.Mixed
  },
  
  // 通知状态
  status: { 
    type: String, 
    enum: ['unread', 'read', 'handled'], 
    default: 'unread' 
  },
  priority: { 
    type: String, 
    enum: ['low', 'normal', 'high', 'urgent'], 
    default: 'normal' 
  },
  
  // 展示设置
  display: {
    icon: String,
    color: { type: String, default: '#007AFF' },
    sound: { type: String, default: 'default' },
    badge: { type: Boolean, default: true }
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  readAt: Date,
  expiredAt: Date,
  handledAt: Date
});

// 索引
notificationSchema.index({ userId: 1, status: 1, createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ expiredAt: 1 }, { expireAfterSeconds: 0 });
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ userId: 1, type: 1, status: 1 });

// 中间件：自动设置过期时间
notificationSchema.pre('save', function(next) {
  if (this.isNew && !this.expiredAt) {
    // 默认30天后过期
    this.expiredAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  }
  next();
});

// 静态方法：创建通知
notificationSchema.statics.createNotification = async function(userId, notificationData) {
  const {
    type,
    title,
    content,
    relatedData = {},
    priority = 'normal',
    display = {},
    expiredAt
  } = notificationData;

  const notification = new this({
    userId,
    type,
    title,
    content,
    relatedData,
    priority,
    display: {
      icon: display.icon || this.getDefaultIcon(type),
      color: display.color || '#007AFF',
      sound: display.sound || 'default',
      badge: display.badge !== false
    },
    expiredAt: expiredAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  });

  await notification.save();
  await notification.populate([
    { path: 'relatedData.fromUserId', select: 'profile.nickname profile.avatar' },
    { path: 'conversationId', select: 'type title' }
  ]);

  return notification;
};

// 静态方法：获取默认图标
notificationSchema.statics.getDefaultIcon = function(type) {
  const iconMap = {
    friend_request: '👋',
    message: '💬',
    card_exchange: '📇',
    system: 'ℹ️',
    ai_chat: '🤖'
  };
  return iconMap[type] || '📱';
};

// 静态方法：获取用户通知列表
notificationSchema.statics.getUserNotifications = async function(userId, options = {}) {
  const { 
    type, 
    status, 
    page = 1, 
    limit = 20, 
    includeRead = true 
  } = options;

  let query = { userId };

  if (type) {
    query.type = type;
  }

  if (status) {
    query.status = status;
  } else if (!includeRead) {
    query.status = { $ne: 'read' };
  }

  const notifications = await this.find(query)
    .populate('relatedData.fromUserId', 'profile.nickname profile.avatar')
    .populate('relatedData.conversationId', 'type title')
    .sort({ priority: -1, createdAt: -1 })
    .limit(limit)
    .skip((page - 1) * limit);

  const total = await this.countDocuments(query);
  const unreadCount = await this.countDocuments({ 
    userId, 
    status: 'unread' 
  });

  return {
    notifications,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    },
    unreadCount
  };
};

// 静态方法：批量标记已读
notificationSchema.statics.markAsRead = async function(userId, notificationIds = []) {
  let query = { userId, status: 'unread' };
  
  if (notificationIds.length > 0) {
    query._id = { $in: notificationIds };
  }

  const result = await this.updateMany(
    query,
    {
      status: 'read',
      readAt: new Date()
    }
  );

  return result;
};

// 静态方法：清理过期通知
notificationSchema.statics.cleanupExpired = async function() {
  const result = await this.deleteMany({
    expiredAt: { $lt: new Date() }
  });

  return result;
};

// 静态方法：获取未读数量统计
notificationSchema.statics.getUnreadStats = async function(userId) {
  const pipeline = [
    { 
      $match: { 
        userId: new mongoose.Types.ObjectId(userId), 
        status: 'unread' 
      } 
    },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 }
      }
    }
  ];

  const stats = await this.aggregate(pipeline);
  const total = stats.reduce((sum, item) => sum + item.count, 0);

  return {
    total,
    byType: stats.reduce((obj, item) => {
      obj[item._id] = item.count;
      return obj;
    }, {})
  };
};

// 实例方法：标记已读
notificationSchema.methods.markAsRead = function() {
  if (this.status === 'unread') {
    this.status = 'read';
    this.readAt = new Date();
  }
  return this.save();
};

// 实例方法：标记已处理
notificationSchema.methods.markAsHandled = function() {
  this.status = 'handled';
  this.handledAt = new Date();
  return this.save();
};

// 实例方法：检查是否过期
notificationSchema.methods.isExpired = function() {
  return this.expiredAt && this.expiredAt < new Date();
};

// 静态方法：创建好友请求通知
notificationSchema.statics.createFriendRequestNotification = async function(toUserId, fromUser, friendRequestId, message) {
  return await this.createNotification(toUserId, {
    type: 'friend_request',
    title: '新的好友请求',
    content: `${fromUser.profile.nickname}想要添加你为好友${message ? ': ' + message : ''}`,
    relatedData: {
      fromUserId: fromUser._id,
      friendRequestId,
      actionType: 'friend_request'
    },
    priority: 'normal'
  });
};

// 静态方法：创建消息通知
notificationSchema.statics.createMessageNotification = async function(toUserId, fromUser, message) {
  return await this.createNotification(toUserId, {
    type: 'message',
    title: '新消息',
    content: `${fromUser.profile.nickname}: ${message.getSummary()}`,
    relatedData: {
      fromUserId: fromUser._id,
      conversationId: message.conversationId,
      messageId: message._id,
      actionType: 'new_message'
    },
    priority: 'normal'
  });
};

// 静态方法：创建名片交换通知
notificationSchema.statics.createCardExchangeNotification = async function(toUserId, fromUser, action) {
  const actionText = action === 'request' ? '请求交换名片' : '同意了名片交换';
  
  return await this.createNotification(toUserId, {
    type: 'card_exchange',
    title: '名片交换',
    content: `${fromUser.profile.nickname}${actionText}`,
    relatedData: {
      fromUserId: fromUser._id,
      actionType: action,
      actionData: { action }
    },
    priority: 'normal'
  });
};

// 静态方法：创建系统通知
notificationSchema.statics.createSystemNotification = async function(userId, title, content, actionData = {}) {
  return await this.createNotification(userId, {
    type: 'system',
    title,
    content,
    relatedData: {
      actionType: 'system',
      actionData
    },
    priority: 'normal'
  });
};

module.exports = mongoose.model('Notification', notificationSchema);