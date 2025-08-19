const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { validateRequest, aiSchemas } = require('../middleware/validation.middleware');
const { aiChatLimiter } = require('../middleware/rateLimit.middleware');
const aiController = require('../controllers/ai.controller');

/**
 * @swagger
 * tags:
 *   name: AI
 *   description: AI相关接口
 */

/**
 * @swagger
 * /api/v1/ai/knowledge-base:
 *   get:
 *     summary: 获取用户知识库
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/knowledge-base',
  aiController.getKnowledgeBase
);

/**
 * @swagger
 * /api/v1/ai/knowledge-base:
 *   post:
 *     summary: 创建或更新用户知识库
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: 知识库名称
 *               description:
 *                 type: string
 *                 description: 知识库描述
 *               entries:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     category:
 *                       type: string
 *                       enum: [personal_info, work, hobby, experience, skill, other]
 *                     question:
 *                       type: string
 *                     answer:
 *                       type: string
 *                     keywords:
 *                       type: array
 *                       items:
 *                         type: string
 *                     priority:
 *                       type: integer
 *                       enum: [1, 2, 3]
 *     responses:
 *       200:
 *         description: 创建/更新成功
 *       422:
 *         description: 参数验证失败
 */
router.post('/knowledge-base',
  validateRequest(aiSchemas.createKnowledgeBase),
  aiController.createOrUpdateKnowledgeBase
);

/**
 * @swagger
 * /api/v1/ai/chat:
 *   post:
 *     summary: AI聊天
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               targetUserId:
 *                 type: string
 *                 description: 目标用户ID
 *               message:
 *                 type: string
 *                 description: 用户消息
 *               context:
 *                 type: object
 *                 properties:
 *                   previousMessages:
 *                     type: array
 *                     items:
 *                       type: object
 *                       properties:
 *                         role:
 *                           type: string
 *                           enum: [user, assistant]
 *                         content:
 *                           type: string
 *     responses:
 *       200:
 *         description: 聊天成功
 *       422:
 *         description: 参数验证失败
 *       429:
 *         description: 请求过于频繁
 */
router.post('/chat',
  aiChatLimiter,
  validateRequest(aiSchemas.aiChat),
  aiController.chat
);

/**
 * @swagger
 * /api/v1/ai/preset-questions:
 *   get:
 *     summary: 获取用户预设问题
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/preset-questions',
  aiController.getPresetQuestions
);

/**
 * @swagger
 * /api/v1/ai/preset-questions:
 *   post:
 *     summary: 设置用户预设问题
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               questions:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     question:
 *                       type: string
 *                     answer:
 *                       type: string
 *     responses:
 *       200:
 *         description: 设置成功
 *       422:
 *         description: 参数验证失败
 */
router.post('/preset-questions',
  validateRequest(aiSchemas.setPresetQuestions),
  aiController.setPresetQuestions
);

/**
 * @swagger
 * /api/v1/ai/agents/{agentId}:
 *   get:
 *     summary: 获取AI代理信息
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: agentId
 *         required: true
 *         schema:
 *           type: string
 *         description: AI代理ID
 *     responses:
 *       200:
 *         description: 获取成功
 *       404:
 *         description: AI代理不存在
 */
router.get('/agents/:agentId',
  validateRequest(Joi.object({
    agentId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  aiController.getAgent
);

/**
 * @swagger
 * /api/v1/ai/conversations/{targetUserId}:
 *   post:
 *     summary: 创建AI会话
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: targetUserId
 *         required: true
 *         schema:
 *           type: string
 *         description: 目标用户ID（被代理的用户）
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               personality:
 *                 type: string
 *                 description: AI个性
 *               context:
 *                 type: string
 *                 description: AI上下文
 *     responses:
 *       201:
 *         description: 创建成功
 *       422:
 *         description: 参数验证失败
 */
router.post('/conversations/:targetUserId',
  validateRequest(Joi.object({
    targetUserId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(Joi.object({
    personality: Joi.string().max(50).optional(),
    context: Joi.string().max(200).optional()
  })),
  aiController.createAIConversation
);

/**
 * @swagger
 * /api/v1/ai/analyze/personality:
 *   post:
 *     summary: AI性格分析
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               messages:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: 用户消息历史
 *               profile:
 *                 type: object
 *                 description: 用户资料信息
 *     responses:
 *       200:
 *         description: 分析成功
 *       422:
 *         description: 参数验证失败
 */
router.post('/analyze/personality',
  validateRequest(Joi.object({
    messages: Joi.array().items(Joi.string()).max(100).required(),
    profile: Joi.object().optional()
  })),
  aiController.analyzePersonality
);

module.exports = router;
