const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { validateRequest, chatSchemas } = require('../middleware/validation.middleware');
const { messageLimiter } = require('../middleware/rateLimit.middleware');
const chatController = require('../controllers/chat.controller');

/**
 * @swagger
 * tags:
 *   name: Chat
 *   description: 聊天相关接口
 */

/**
 * @swagger
 * /api/v1/conversations:
 *   get:
 *     summary: 获取会话列表
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [private, ai_agent]
 *         description: 会话类型
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: 每页数量
 *       - in: query
 *         name: showArchived
 *         schema:
 *           type: boolean
 *           default: false
 *         description: 是否显示已归档的会话
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/',
  chatController.getConversations
);

/**
 * @swagger
 * /api/v1/conversations/{conversationId}/messages:
 *   get:
 *     summary: 获取会话消息
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         description: 会话ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: 每页数量
 *       - in: query
 *         name: before
 *         schema:
 *           type: string
 *         description: 获取此消息ID之前的消息
 *     responses:
 *       200:
 *         description: 获取成功
 *       404:
 *         description: 会话不存在
 */
router.get('/:conversationId/messages',
  validateRequest(Joi.object({
    conversationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  chatController.getMessages
);

/**
 * @swagger
 * /api/v1/conversations/{conversationId}/messages:
 *   post:
 *     summary: 发送消息
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         description: 会话ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [text]
 *                   content:
 *                     type: object
 *                     properties:
 *                       text:
 *                         type: string
 *                   replyTo:
 *                     type: string
 *               - type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [image]
 *                   content:
 *                     type: object
 *                     properties:
 *                       image:
 *                         type: object
 *                         properties:
 *                           url:
 *                             type: string
 *                           thumbnail:
 *                             type: string
 *                           width:
 *                             type: integer
 *                           height:
 *                             type: integer
 *                           size:
 *                             type: integer
 *               - type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                     enum: [business_card]
 *                   content:
 *                     type: object
 *                     properties:
 *                       businessCard:
 *                         type: object
 *                         properties:
 *                           userId:
 *                             type: string
 *     responses:
 *       201:
 *         description: 发送成功
 *       422:
 *         description: 参数验证失败
 *       429:
 *         description: 发送过于频繁
 */
router.post('/:conversationId/messages',
  messageLimiter,
  validateRequest(Joi.object({
    conversationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(Joi.alternatives().try(
    chatSchemas.sendTextMessage,
    chatSchemas.sendImageMessage,
    chatSchemas.sendBusinessCardMessage
  )),
  chatController.sendMessage
);

/**
 * @swagger
 * /api/v1/conversations/{conversationId}/read:
 *   patch:
 *     summary: 标记消息已读
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         description: 会话ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               messageId:
 *                 type: string
 *                 description: 消息ID
 *     responses:
 *       200:
 *         description: 标记成功
 *       422:
 *         description: 参数验证失败
 */
router.patch('/:conversationId/read',
  validateRequest(Joi.object({
    conversationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(chatSchemas.markAsRead),
  chatController.markAsRead
);

/**
 * @swagger
 * /api/v1/conversations/{conversationId}/pin:
 *   patch:
 *     summary: 置顶/取消置顶会话
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         description: 会话ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isPinned:
 *                 type: boolean
 *                 description: 是否置顶
 *     responses:
 *       200:
 *         description: 操作成功
 *       422:
 *         description: 参数验证失败
 */
router.patch('/:conversationId/pin',
  validateRequest(Joi.object({
    conversationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(chatSchemas.pinConversation),
  chatController.pinConversation
);

/**
 * @swagger
 * /api/v1/conversations/{conversationId}/archive:
 *   patch:
 *     summary: 归档/取消归档会话
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         description: 会话ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isArchived:
 *                 type: boolean
 *                 description: 是否归档
 *     responses:
 *       200:
 *         description: 操作成功
 *       422:
 *         description: 参数验证失败
 */
router.patch('/:conversationId/archive',
  validateRequest(Joi.object({
    conversationId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(Joi.object({
    isArchived: Joi.boolean().required()
  })),
  chatController.archiveConversation
);

/**
 * @swagger
 * /api/v1/conversations/private/{friendId}:
 *   post:
 *     summary: 创建或获取私聊会话
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: friendId
 *         required: true
 *         schema:
 *           type: string
 *         description: 好友ID
 *     responses:
 *       200:
 *         description: 获取成功
 *       201:
 *         description: 创建成功
 *       404:
 *         description: 好友不存在
 */
router.post('/private/:friendId',
  validateRequest(Joi.object({
    friendId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  chatController.createOrGetPrivateConversation
);

module.exports = router;
