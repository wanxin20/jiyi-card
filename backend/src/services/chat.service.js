const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Friendship = require('../models/Friendship');
const User = require('../models/User');
const logger = require('../utils/logger');
const { BusinessError, NotFoundError } = require('../middleware/error.middleware');

class ChatService {
  /**
   * 获取会话列表
   * @param {string} userId 用户ID
   * @param {Object} options 选项
   * @returns {Object} 会话列表
   */
  async getConversations(userId, options = {}) {
    const { type, page = 1, limit = 20, showArchived = false } = options;

    return await Conversation.getUserConversations(userId, {
      type,
      page: parseInt(page),
      limit: parseInt(limit),
      showArchived: showArchived === 'true'
    });
  }

  /**
   * 获取会话消息
   * @param {string} userId 用户ID
   * @param {string} conversationId 会话ID
   * @param {Object} options 选项
   * @returns {Object} 消息列表
   */
  async getMessages(userId, conversationId, options = {}) {
    const { page = 1, limit = 20, before } = options;

    // 验证用户是否有权限访问此会话
    const conversation = await Conversation.findById(conversationId);
    
    console.log('🔍 查找会话调试信息:');
    console.log('请求的conversationId:', conversationId);
    console.log('当前用户ID:', userId);
    console.log('找到的会话:', conversation ? '存在' : '不存在');
    
    if (!conversation) {
      // 额外调试：查看用户的所有会话
      const userConversations = await Conversation.find({
        'participants.userId': userId,
        'participants.isActive': true
      }).select('_id type participants');
      
      console.log('🔍 用户的所有会话:', userConversations.map(c => ({
        id: c._id.toString(),
        type: c.type,
        participants: c.participants.map(p => ({ userId: p.userId.toString(), isActive: p.isActive }))
      })));
      
      throw new NotFoundError('会话不存在');
    }

    console.log('🔍 会话详情:', {
      id: conversation._id.toString(),
      type: conversation.type,
      participants: conversation.participants.map(p => ({
        userId: p.userId.toString(),
        isActive: p.isActive,
        role: p.role
      }))
    });

    const isParticipant = conversation.participants.some(
      p => p.userId.toString() === userId.toString() && p.isActive
    );

    console.log('🔍 权限检查结果:', {
      isParticipant,
      userId: userId.toString(),
      userIdType: typeof userId,
      participantUserIds: conversation.participants.map(p => p.userId.toString()),
      activeParticipants: conversation.participants.filter(p => p.isActive).map(p => p.userId.toString()),
      comparisonDetails: conversation.participants.map(p => ({
        participantId: p.userId.toString(),
        isEqual: p.userId.toString() === userId.toString(),
        isActive: p.isActive,
        bothConditions: p.userId.toString() === userId.toString() && p.isActive
      }))
    });

    if (!isParticipant) {
      throw new BusinessError('无权访问此会话');
    }

    let query = { conversationId };

    if (before) {
      const beforeMessage = await Message.findById(before);
      if (beforeMessage) {
        query.sentAt = { $lt: beforeMessage.sentAt };
      }
    }

    const messages = await Message.find(query)
      .populate('senderId', 'profile.nickname profile.avatar')
      .populate('replyTo', 'content senderId sentAt')
      .sort({ sentAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Message.countDocuments({ conversationId });

    return {
      messages: messages.reverse(), // 按时间正序返回
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        hasMore: total > page * limit
      }
    };
  }

  /**
   * 发送消息
   * @param {string} userId 用户ID
   * @param {string} conversationId 会话ID
   * @param {Object} messageData 消息数据
   * @returns {Object} 消息
   */
  async sendMessage(userId, conversationId, messageData) {
    // 验证会话存在性和权限
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new NotFoundError('会话不存在');
    }

    const isParticipant = conversation.participants.some(
      p => p.userId.toString() === userId.toString() && p.isActive
    );

    if (!isParticipant) {
      throw new BusinessError('无权在此会话中发送消息');
    }

    // 创建消息
    const message = new Message({
      conversationId,
      senderId: userId,
      content: {
        ...messageData.content,
        type: messageData.type
      },
      replyTo: messageData.replyTo,
      sentAt: new Date()
    });

    await message.save();
    await message.populate([
      { path: 'senderId', select: 'profile.nickname profile.avatar' },
      { path: 'replyTo', select: 'content senderId sentAt' }
    ]);

    // 暂时禁用lastMessage更新，避免类型转换错误
    // await Conversation.updateLastMessage(conversationId, message);
    console.log('⚠️  暂时跳过lastMessage更新，消息已保存');

    logger.info('消息已发送:', { 
      conversationId, 
      senderId: userId, 
      type: messageData.type 
    });

    return message;
  }

  /**
   * 标记消息已读
   * @param {string} userId 用户ID
   * @param {string} conversationId 会话ID
   * @param {string} messageId 消息ID
   */
  async markAsRead(userId, conversationId, messageId) {
    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('消息不存在');
    }

    if (message.conversationId.toString() !== conversationId) {
      throw new BusinessError('消息不属于此会话');
    }

    // 验证用户权限
    const conversation = await Conversation.findById(conversationId);
    const isParticipant = conversation.participants.some(
      p => p.userId.toString() === userId
    );

    if (!isParticipant) {
      throw new BusinessError('无权操作此会话');
    }

    // 更新已读状态
    const existingRead = message.readStatus.find(
      rs => rs.userId.toString() === userId
    );

    if (!existingRead) {
      message.readStatus.push({
        userId,
        readAt: new Date()
      });
      await message.save();
    }

    logger.info('消息已标记为已读:', { userId, messageId });
  }

  /**
   * 置顶/取消置顶会话
   * @param {string} userId 用户ID
   * @param {string} conversationId 会话ID
   * @param {boolean} isPinned 是否置顶
   * @returns {Object} 会话
   */
  async pinConversation(userId, conversationId, isPinned) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new NotFoundError('会话不存在');
    }

    const isParticipant = conversation.participants.some(
      p => p.userId.toString() === userId
    );

    if (!isParticipant) {
      throw new BusinessError('无权操作此会话');
    }

    return await Conversation.setPinned(conversationId, userId, isPinned);
  }

  /**
   * 归档/取消归档会话
   * @param {string} userId 用户ID
   * @param {string} conversationId 会话ID
   * @param {boolean} isArchived 是否归档
   * @returns {Object} 会话
   */
  async archiveConversation(userId, conversationId, isArchived) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new NotFoundError('会话不存在');
    }

    const isParticipant = conversation.participants.some(
      p => p.userId.toString() === userId
    );

    if (!isParticipant) {
      throw new BusinessError('无权操作此会话');
    }

    if (isArchived) {
      return await Conversation.hideConversation(conversationId, userId);
    } else {
      return await Conversation.findByIdAndUpdate(
        conversationId,
        {
          'settings.isArchived': false,
          updatedAt: new Date()
        },
        { new: true }
      );
    }
  }

  /**
   * 创建或获取私聊会话
   * @param {string} userId 用户ID
   * @param {string} friendId 好友ID
   * @returns {Object} 会话
   */
  async createOrGetPrivateConversation(userId, friendId) {
    // 验证好友关系
    const friendship = await Friendship.findOne({
      userId,
      friendId
    });

    if (!friendship) {
      throw new BusinessError('只能与好友创建私聊会话');
    }

    // 查找或创建会话
    const conversation = await Conversation.findOrCreatePrivateConversation(userId, friendId);

    logger.info('私聊会话已创建/获取:', { userId, friendId, conversationId: conversation._id });

    return conversation;
  }
}

module.exports = new ChatService();
