const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  conversationId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Conversation', 
    required: true 
  },
  
  // 发送者信息
  senderId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  senderType: { 
    type: String, 
    enum: ['user', 'ai_agent', 'system'], 
    default: 'user' 
  },
  
  // 消息内容
  content: {
    text: String,
    type: { 
      type: String, 
      enum: ['text', 'image', 'business_card', 'system'], 
      required: true 
    },
    
    // 图片消息专用
    image: {
      url: String,
      thumbnail: String,
      width: Number,
      height: Number,
      size: Number
    },
    
    // 名片消息专用
    businessCard: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      snapshot: mongoose.Schema.Types.Mixed // 名片快照
    },
    
    // 系统消息专用
    systemAction: {
      action: String,
      data: mongoose.Schema.Types.Mixed
    }
  },
  
  // 消息状态
  status: { 
    type: String, 
    enum: ['sending', 'sent', 'delivered', 'read', 'failed'], 
    default: 'sent' 
  },
  
  // 已读状态
  readStatus: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    readAt: { type: Date, default: Date.now }
  }],
  
  // 回复信息
  replyTo: {
    messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    content: String,
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  
  // AI 相关（AI消息专用）
  aiMetadata: {
    confidence: Number,
    model: String,
    tokens: Number,
    responseTime: Number,
    knowledgeBaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIKnowledgeBase' }
  },
  
  // 时间戳
  sentAt: { type: Date, default: Date.now },
  deliveredAt: Date,
  editedAt: Date,
  
  // 系统字段
  isDeleted: { type: Boolean, default: false },
  deletedAt: Date
});

// 索引
messageSchema.index({ conversationId: 1, sentAt: -1 });
messageSchema.index({ senderId: 1, sentAt: -1 });
messageSchema.index({ 'content.type': 1, sentAt: -1 });
messageSchema.index({ status: 1, sentAt: -1 });
messageSchema.index({ sentAt: -1 });

// 复合索引：查询会话消息
messageSchema.index({
  conversationId: 1,
  isDeleted: 1,
  sentAt: -1
});

// 中间件：删除消息时的处理
messageSchema.pre('save', function(next) {
  if (this.isModified('isDeleted') && this.isDeleted) {
    this.deletedAt = new Date();
  }
  next();
});

// 静态方法：获取会话消息
messageSchema.statics.getConversationMessages = async function(conversationId, options = {}) {
  const { 
    page = 1, 
    limit = 20, 
    before, 
    after, 
    messageType,
    senderId 
  } = options;

  let query = {
    conversationId,
    isDeleted: false
  };

  // 时间范围查询
  if (before) {
    const beforeMessage = await this.findById(before);
    if (beforeMessage) {
      query.sentAt = { $lt: beforeMessage.sentAt };
    }
  }

  if (after) {
    const afterMessage = await this.findById(after);
    if (afterMessage) {
      query.sentAt = { $gt: afterMessage.sentAt };
    }
  }

  // 消息类型筛选
  if (messageType) {
    query['content.type'] = messageType;
  }

  // 发送者筛选
  if (senderId) {
    query.senderId = senderId;
  }

  const messages = await this.find(query)
    .populate('senderId', 'profile.nickname profile.avatar')
    .populate('replyTo.senderId', 'profile.nickname profile.avatar')
    .populate('content.businessCard.userId', 'profile.nickname profile.avatar businessCard')
    .sort({ sentAt: -1 })
    .limit(limit)
    .skip((page - 1) * limit);

  const total = await this.countDocuments({ conversationId, isDeleted: false });

  return {
    messages: messages.reverse(), // 按时间正序返回
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

// 静态方法：标记消息已读
messageSchema.statics.markAsRead = async function(messageId, userId) {
  const message = await this.findById(messageId);
  if (!message) {
    throw new Error('消息不存在');
  }

  // 检查是否已经标记为已读
  const existingRead = message.readStatus.find(
    rs => rs.userId.toString() === userId.toString()
  );

  if (!existingRead) {
    message.readStatus.push({
      userId,
      readAt: new Date()
    });
    
    // 更新消息状态
    if (message.status !== 'read') {
      message.status = 'read';
    }
    
    await message.save();
  }

  return message;
};

// 静态方法：批量标记已读
messageSchema.statics.markMultipleAsRead = async function(conversationId, userId, lastMessageId) {
  const lastMessage = await this.findById(lastMessageId);
  if (!lastMessage) {
    throw new Error('消息不存在');
  }

  // 标记指定时间之前的所有未读消息为已读
  const result = await this.updateMany(
    {
      conversationId,
      sentAt: { $lte: lastMessage.sentAt },
      senderId: { $ne: userId }, // 不标记自己发送的消息
      'readStatus.userId': { $ne: userId }, // 未读的消息
      isDeleted: false
    },
    {
      $push: {
        readStatus: {
          userId,
          readAt: new Date()
        }
      },
      $set: {
        status: 'read'
      }
    }
  );

  return result;
};

// 静态方法：删除消息（软删除）
messageSchema.statics.softDelete = async function(messageId, userId) {
  const message = await this.findById(messageId);
  if (!message) {
    throw new Error('消息不存在');
  }

  // 只有发送者可以删除消息
  if (message.senderId.toString() !== userId.toString()) {
    throw new Error('无权删除此消息');
  }

  message.isDeleted = true;
  message.deletedAt = new Date();
  await message.save();

  return message;
};

// 静态方法：获取未读消息数量
messageSchema.statics.getUnreadCount = async function(conversationId, userId) {
  const count = await this.countDocuments({
    conversationId,
    senderId: { $ne: userId },
    'readStatus.userId': { $ne: userId },
    isDeleted: false
  });

  return count;
};

// 静态方法：创建系统消息
messageSchema.statics.createSystemMessage = async function(conversationId, action, data = {}) {
  const message = new this({
    conversationId,
    senderId: null, // 系统消息没有发送者
    senderType: 'system',
    content: {
      type: 'system',
      systemAction: {
        action,
        data
      }
    },
    status: 'sent'
  });

  await message.save();
  return message;
};

// 静态方法：创建文本消息
messageSchema.statics.createTextMessage = async function(conversationId, senderId, text, replyTo = null) {
  const message = new this({
    conversationId,
    senderId,
    senderType: 'user',
    content: {
      type: 'text',
      text
    },
    replyTo: replyTo ? { messageId: replyTo } : null,
    status: 'sent'
  });

  await message.save();
  await message.populate([
    { path: 'senderId', select: 'profile.nickname profile.avatar' },
    { path: 'replyTo.messageId', select: 'content senderId sentAt' }
  ]);

  return message;
};

// 静态方法：创建图片消息
messageSchema.statics.createImageMessage = async function(conversationId, senderId, imageData) {
  const message = new this({
    conversationId,
    senderId,
    senderType: 'user',
    content: {
      type: 'image',
      image: imageData
    },
    status: 'sent'
  });

  await message.save();
  await message.populate('senderId', 'profile.nickname profile.avatar');

  return message;
};

// 静态方法：创建名片消息
messageSchema.statics.createBusinessCardMessage = async function(conversationId, senderId, targetUserId) {
  const User = require('./User');
  const targetUser = await User.findById(targetUserId)
    .select('profile businessCard verification');

  if (!targetUser) {
    throw new Error('目标用户不存在');
  }

  const message = new this({
    conversationId,
    senderId,
    senderType: 'user',
    content: {
      type: 'business_card',
      businessCard: {
        userId: targetUserId,
        snapshot: {
          profile: targetUser.profile,
          businessCard: targetUser.businessCard,
          isVerified: targetUser.verification.isVerified
        }
      }
    },
    status: 'sent'
  });

  await message.save();
  await message.populate([
    { path: 'senderId', select: 'profile.nickname profile.avatar' },
    { path: 'content.businessCard.userId', select: 'profile.nickname profile.avatar businessCard' }
  ]);

  return message;
};

// 实例方法：检查是否已被用户读取
messageSchema.methods.isReadBy = function(userId) {
  return this.readStatus.some(rs => rs.userId.toString() === userId.toString());
};

// 实例方法：获取消息摘要
messageSchema.methods.getSummary = function() {
  switch (this.content.type) {
    case 'text':
      return this.content.text || '';
    case 'image':
      return '[图片]';
    case 'business_card':
      return '[名片]';
    case 'system':
      return '[系统消息]';
    default:
      return '[消息]';
  }
};

// 虚拟字段：消息年龄
messageSchema.virtual('age').get(function() {
  return Date.now() - this.sentAt.getTime();
});

// JSON序列化时的处理
messageSchema.methods.toJSON = function() {
  const message = this.toObject();
  
  // 如果是已删除的消息，只返回基本信息
  if (message.isDeleted) {
    return {
      _id: message._id,
      conversationId: message.conversationId,
      isDeleted: true,
      deletedAt: message.deletedAt
    };
  }
  
  return message;
};

module.exports = mongoose.model('Message', messageSchema);
