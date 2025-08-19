const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  type: { 
    type: String, 
    enum: ['private', 'ai_agent'], 
    required: true 
  },
  
  // 会话参与者
  participants: [{
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'User', 
      required: true 
    },
    role: { 
      type: String, 
      enum: ['member', 'ai_agent'], 
      default: 'member' 
    },
    joinedAt: { type: Date, default: Date.now },
    leftAt: Date,
    isActive: { type: Boolean, default: true }
  }],
  
  // 会话信息
  title: String,
  avatar: String,
  
  // 最后一条消息
  lastMessage: {
    messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    content: String,
    type: String,
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    sentAt: Date
  },
  
  // AI 代理设置（AI会话专用）
  aiAgent: {
    agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    personality: { type: String, default: 'friendly' },
    context: String,
    knowledgeBaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'AIKnowledgeBase' }
  },
  
  // 会话设置
  settings: {
    isArchived: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    muteUntil: Date
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 索引
conversationSchema.index({ 'participants.userId': 1 });
conversationSchema.index({ type: 1, updatedAt: -1 });
conversationSchema.index({ 'lastMessage.sentAt': -1 });
conversationSchema.index({ 'settings.isPinned': -1, updatedAt: -1 });

// 复合索引：查找私聊会话
conversationSchema.index({
  type: 1,
  'participants.userId': 1
});

// 中间件：更新时间
conversationSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// 静态方法：获取用户会话列表
conversationSchema.statics.getUserConversations = async function(userId, options = {}) {
  const { type, page = 1, limit = 20, showArchived = false } = options;

  const query = {
    'participants.userId': userId,
    'participants.isActive': true
  };

  if (type) {
    query.type = type;
  }

  if (!showArchived) {
    query['settings.isArchived'] = { $ne: true };
  }

  const conversations = await this.find(query)
    .populate({
      path: 'participants.userId',
      select: 'profile.nickname profile.avatar'
    })
    .populate('lastMessage.senderId', 'profile.nickname profile.avatar')
    .sort({ 
      'settings.isPinned': -1, 
      'lastMessage.sentAt': -1, 
      updatedAt: -1 
    })
    .limit(limit)
    .skip((page - 1) * limit);

  const total = await this.countDocuments(query);

  return {
    conversations,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

// 静态方法：查找或创建私聊会话
conversationSchema.statics.findOrCreatePrivateConversation = async function(userId1, userId2) {
  // 先查找已存在的会话
  let conversation = await this.findOne({
    type: 'private',
    $and: [
      { 'participants.userId': userId1 },
      { 'participants.userId': userId2 }
    ]
  }).populate('participants.userId', 'profile.nickname profile.avatar');

  if (conversation) {
    return conversation;
  }

  // 创建新的私聊会话
  conversation = new this({
    type: 'private',
    participants: [
      { userId: userId1, role: 'member' },
      { userId: userId2, role: 'member' }
    ]
  });

  await conversation.save();
  await conversation.populate('participants.userId', 'profile.nickname profile.avatar');

  return conversation;
};

// 静态方法：更新最后一条消息
conversationSchema.statics.updateLastMessage = async function(conversationId, message) {
  try {
    // 根据消息类型确定显示内容
    let displayContent = '';
    if (message.content.type === 'text') {
      displayContent = message.content.text;
    } else if (message.content.type === 'image') {
      displayContent = '[图片]';
    } else if (message.content.type === 'business_card') {
      displayContent = '[名片]';
    } else {
      displayContent = '[消息]';
    }
    
    const lastMessageData = {
      messageId: message._id,
      content: displayContent,
      type: message.content.type,
      senderId: message.senderId,
      sentAt: message.sentAt
    };
    
    console.log('🔍 准备更新lastMessage:', lastMessageData);
    
    // 尝试先查找会话以确认现有结构
    const existingConversation = await this.findById(conversationId);
    console.log('🔍 现有会话的lastMessage类型:', typeof existingConversation?.lastMessage);
    console.log('🔍 现有会话的lastMessage内容:', existingConversation?.lastMessage);
    
    // 如果类型不匹配，先清除再设置
    if (typeof existingConversation?.lastMessage === 'string') {
      console.log('🔄 检测到lastMessage是字符串类型，先清除再设置');
      await this.findByIdAndUpdate(
        conversationId,
        {
          $unset: { lastMessage: 1 }
        }
      );
    }
    
    return await this.findByIdAndUpdate(
      conversationId,
      {
        $set: {
          lastMessage: lastMessageData,
          updatedAt: new Date()
        }
      },
      { new: true, runValidators: false }
    );
  } catch (error) {
    console.error('❌ 更新lastMessage失败:', error);
    throw error;
  }
};

// 静态方法：置顶/取消置顶会话
conversationSchema.statics.setPinned = async function(conversationId, userId, isPinned) {
  return await this.findByIdAndUpdate(
    conversationId,
    {
      'settings.isPinned': isPinned,
      updatedAt: new Date()
    },
    { new: true }
  );
};

// 静态方法：隐藏会话
conversationSchema.statics.hideConversation = async function(conversationId, userId) {
  // 将用户在此会话中标记为非活跃
  return await this.findOneAndUpdate(
    {
      _id: conversationId,
      'participants.userId': userId
    },
    {
      $set: {
        'participants.$.isActive': false,
        'participants.$.leftAt': new Date(),
        updatedAt: new Date()
      }
    },
    { new: true }
  );
};

// 静态方法：创建AI代理会话
conversationSchema.statics.createAIConversation = async function(userId, agentId, options = {}) {
  const { personality = 'friendly', context, knowledgeBaseId } = options;

  const conversation = new this({
    type: 'ai_agent',
    participants: [
      { userId, role: 'member' },
      { userId: agentId, role: 'ai_agent' }
    ],
    aiAgent: {
      agentId,
      personality,
      context,
      knowledgeBaseId
    }
  });

  await conversation.save();
  await conversation.populate('participants.userId', 'profile.nickname profile.avatar');

  return conversation;
};

// 实例方法：检查用户是否为参与者
conversationSchema.methods.isParticipant = function(userId) {
  return this.participants.some(p => 
    p.userId.toString() === userId.toString() && p.isActive
  );
};

// 实例方法：获取其他参与者
conversationSchema.methods.getOtherParticipants = function(userId) {
  return this.participants.filter(p => 
    p.userId.toString() !== userId.toString() && p.isActive
  );
};

// 实例方法：获取会话显示信息
conversationSchema.methods.getDisplayInfo = function(currentUserId) {
  if (this.type === 'private') {
    const otherParticipant = this.getOtherParticipants(currentUserId)[0];
    if (otherParticipant && otherParticipant.userId) {
      return {
        title: otherParticipant.userId.profile.nickname,
        avatar: otherParticipant.userId.profile.avatar
      };
    }
  }

  return {
    title: this.title || 'AI助手',
    avatar: this.avatar
  };
};

module.exports = mongoose.model('Conversation', conversationSchema);