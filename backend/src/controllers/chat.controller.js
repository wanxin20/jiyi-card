const chatService = require('../services/chat.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class ChatController {
  /**
   * 获取会话列表
   */
  getConversations = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const queryParams = req.query;
    
    const result = await chatService.getConversations(userId, queryParams);
    
    sendSuccessResponse(res, result, '获取会话列表成功');
  });

  /**
   * 获取会话消息
   */
  getMessages = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const conversationId = req.params.conversationId;
    const queryParams = req.query;
    
    const result = await chatService.getMessages(userId, conversationId, queryParams);
    
    sendSuccessResponse(res, result, '获取消息成功');
  });

  /**
   * 发送消息
   */
  sendMessage = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const conversationId = req.params.conversationId;
    const messageData = req.body;
    
    logger.info('发送消息:', { userId, conversationId, type: messageData.type });
    
    const message = await chatService.sendMessage(userId, conversationId, messageData);
    
    sendSuccessResponse(res, message, '消息发送成功', 201);
  });

  /**
   * 标记消息已读
   */
  markAsRead = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const conversationId = req.params.conversationId;
    const { messageId } = req.body;
    
    await chatService.markAsRead(userId, conversationId, messageId);
    
    sendSuccessResponse(res, null, '消息已标记为已读');
  });

  /**
   * 置顶/取消置顶会话
   */
  pinConversation = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const conversationId = req.params.conversationId;
    const { isPinned } = req.body;
    
    logger.info('置顶会话:', { userId, conversationId, isPinned });
    
    const conversation = await chatService.pinConversation(userId, conversationId, isPinned);
    
    const message = isPinned ? '会话已置顶' : '会话已取消置顶';
    sendSuccessResponse(res, conversation, message);
  });

  /**
   * 归档/取消归档会话
   */
  archiveConversation = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const conversationId = req.params.conversationId;
    const { isArchived } = req.body;
    
    logger.info('归档会话:', { userId, conversationId, isArchived });
    
    const conversation = await chatService.archiveConversation(userId, conversationId, isArchived);
    
    const message = isArchived ? '会话已归档' : '会话已取消归档';
    sendSuccessResponse(res, conversation, message);
  });

  /**
   * 创建或获取私聊会话
   */
  createOrGetPrivateConversation = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const friendId = req.params.friendId;
    
    logger.info('创建/获取私聊会话:', { userId, friendId });
    
    const conversation = await chatService.createOrGetPrivateConversation(userId, friendId);
    
    sendSuccessResponse(res, conversation, '获取会话成功');
  });
}

module.exports = new ChatController();
