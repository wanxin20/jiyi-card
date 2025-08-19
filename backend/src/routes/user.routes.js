const express = require('express');
const Joi = require('joi');
const userController = require('../controllers/user.controller');
const { validateRequest, userSchemas, commonSchemas, aiSchemas, friendSchemas } = require('../middleware/validation.middleware');
const { verificationMiddleware } = require('../middleware/auth.middleware');
const { searchLimiter, realNameVerificationLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

/**
 * @swagger
 * /api/v1/users/profile:
 *   get:
 *     summary: 获取当前用户资料
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 *       401:
 *         description: 需要登录
 */
router.get('/profile', userController.getProfile);

/**
 * @swagger
 * /api/v1/users/profile:
 *   put:
 *     summary: 更新用户资料
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               profile:
 *                 type: object
 *                 properties:
 *                   nickname:
 *                     type: string
 *                     maxLength: 20
 *                   gender:
 *                     type: string
 *                     enum: [male, female, unknown]
 *                   age:
 *                     type: number
 *                     minimum: 16
 *                     maximum: 100
 *                   bio:
 *                     type: string
 *                     maxLength: 200
 *                   occupation:
 *                     type: string
 *                     maxLength: 50
 *                   industry:
 *                     type: string
 *                     maxLength: 50
 *                   location:
 *                     type: object
 *                     properties:
 *                       province:
 *                         type: string
 *                       city:
 *                         type: string
 *                       district:
 *                         type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     color:
 *                       type: string
 *                     tagId:
 *                       type: string
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/profile', 
  validateRequest(userSchemas.updateProfile),
  userController.updateProfile
);

/**
 * @swagger
 * /api/v1/users/profile/tags:
 *   get:
 *     summary: 获取用户标签
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code:
 *                   type: number
 *                   example: 200
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       color:
 *                         type: string
 *                       type:
 *                         type: string
 */
router.get('/profile/tags', userController.getProfileTags);

/**
 * @swagger
 * /api/v1/users/profile/tags:
 *   put:
 *     summary: 更新用户标签
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - tags
 *             properties:
 *               tags:
 *                 type: array
 *                 maxItems: 8
 *                 items:
 *                   type: object
 *                   required:
 *                     - id
 *                     - name
 *                   properties:
 *                     id:
 *                       type: string
 *                     name:
 *                       type: string
 *                     type:
 *                       type: string
 *                       enum: [system, custom]
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/profile/tags', userController.updateProfileTags);

/**
 * @swagger
 * /api/v1/users/business-card:
 *   put:
 *     summary: 更新名片信息
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               template:
 *                 type: string
 *               company:
 *                 type: string
 *                 maxLength: 100
 *               position:
 *                 type: string
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               address:
 *                 type: string
 *                 maxLength: 200
 *               logo:
 *                 type: string
 *                 format: uri
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/business-card',
  validateRequest(userSchemas.updateBusinessCard),
  userController.updateBusinessCard
);

/**
 * @swagger
 * /api/v1/users/verification:
 *   post:
 *     summary: 提交实名认证
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - realName
 *               - idNumber
 *               - idCardFront
 *               - idCardBack
 *             properties:
 *               realName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 10
 *               idNumber:
 *                 type: string
 *                 pattern: '^[1-9]\d{5}(18|19|20)\d{2}((0[1-9])|(1[0-2]))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$'
 *               idCardFront:
 *                 type: string
 *                 format: uri
 *               idCardBack:
 *                 type: string
 *                 format: uri
 *     responses:
 *       200:
 *         description: 提交成功
 *       429:
 *         description: 请求过于频繁
 */
router.post('/verification',
  realNameVerificationLimiter,
  validateRequest(userSchemas.verification),
  userController.submitVerification
);

/**
 * @swagger
 * /api/v1/users/settings:
 *   get:
 *     summary: 获取用户设置
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/settings', userController.getSettings);

/**
 * @swagger
 * /api/v1/users/settings/privacy:
 *   put:
 *     summary: 更新隐私设置
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               allowSearch:
 *                 type: boolean
 *               showLocation:
 *                 type: boolean
 *               showBusinessCard:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/settings/privacy', userController.updatePrivacySettings);

/**
 * @swagger
 * /api/v1/users/settings/ai:
 *   put:
 *     summary: 更新AI设置
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               aiPersonality:
 *                 type: string
 *               autoReply:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/settings/ai', userController.updateAISettings);

/**
 * @swagger
 * /api/v1/users/preset-questions:
 *   put:
 *     summary: 设置预设问题
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - questions
 *             properties:
 *               questions:
 *                 type: array
 *                 maxItems: 20
 *                 items:
 *                   type: object
 *                   required:
 *                     - question
 *                     - answer
 *                   properties:
 *                     question:
 *                       type: string
 *                       maxLength: 200
 *                     answer:
 *                       type: string
 *                       maxLength: 1000
 *     responses:
 *       200:
 *         description: 设置成功
 */
router.put('/preset-questions',
  validateRequest(aiSchemas.setPresetQuestions),
  userController.setPresetQuestions
);

/**
 * @swagger
 * /api/v1/users/stats:
 *   get:
 *     summary: 获取用户统计信息
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 profile:
 *                   type: object
 *                   properties:
 *                     completeness:
 *                       type: number
 *                     isVerified:
 *                       type: boolean
 *                 social:
 *                   type: object
 *                   properties:
 *                     friendCount:
 *                       type: number
 *                     messageCount:
 *                       type: number
 */
router.get('/stats', userController.getStats);

/**
 * @swagger
 * /api/v1/users/search:
 *   get:
 *     summary: 搜索用户
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: keyword
 *         schema:
 *           type: string
 *         description: 搜索关键词
 *       - in: query
 *         name: tags
 *         schema:
 *           type: string
 *         description: 标签（逗号分隔）
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *         description: 地区
 *       - in: query
 *         name: gender
 *         schema:
 *           type: string
 *           enum: [male, female]
 *         description: 性别
 *       - in: query
 *         name: ageMin
 *         schema:
 *           type: number
 *         description: 最小年龄
 *       - in: query
 *         name: ageMax
 *         schema:
 *           type: number
 *         description: 最大年龄
 *       - in: query
 *         name: page
 *         schema:
 *           type: number
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           default: 20
 *         description: 每页数量
 *     responses:
 *       200:
 *         description: 搜索成功
 */
router.get('/search',
  searchLimiter,
  validateRequest(friendSchemas.searchUsers, 'query'),
  userController.searchUsers
);

/**
 * @swagger
 * /api/v1/users/check-nickname:
 *   get:
 *     summary: 检查昵称是否可用
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: nickname
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 1
 *           maxLength: 20
 *         description: 要检查的昵称
 *     responses:
 *       200:
 *         description: 检查成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code:
 *                   type: number
 *                   example: 200
 *                 data:
 *                   type: object
 *                   properties:
 *                     nickname:
 *                       type: string
 *                     isAvailable:
 *                       type: boolean
 *                     message:
 *                       type: string
 *       400:
 *         description: 参数错误
 *       401:
 *         description: 需要登录
 */
router.get('/check-nickname', 
  validateRequest(Joi.object({
    nickname: Joi.string().min(1).max(20).required().messages({
      'string.empty': '昵称不能为空',
      'string.max': '昵称不能超过20个字符',
      'any.required': '昵称是必需的'
    })
  }), 'query'),
  userController.checkNickname
);

/**
 * @swagger
 * /api/v1/users/set-initial-nickname:
 *   post:
 *     summary: 设置初始用户名（新用户专用）
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - nickname
 *             properties:
 *               nickname:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 20
 *                 description: 用户名，必须唯一
 *     responses:
 *       200:
 *         description: 设置成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code:
 *                   type: integer
 *                   example: 200
 *                 message:
 *                   type: string
 *                   example: "用户名设置成功"
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       400:
 *         description: 用户名已被占用或格式错误
 *       401:
 *         description: 需要登录
 */
router.post('/set-initial-nickname',
  validateRequest(Joi.object({
    nickname: Joi.string().min(2).max(20).required().messages({
      'string.empty': '用户名不能为空',
      'string.min': '用户名至少需要2个字符',
      'string.max': '用户名不能超过20个字符',
      'any.required': '用户名是必需的'
    })
  }), 'body'),
  userController.setInitialNickname
);

/**
 * @swagger
 * /api/v1/users/account:
 *   delete:
 *     summary: 删除账户
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 删除成功
 */
router.delete('/account', userController.deleteAccount);

/**
 * @swagger
 * /api/v1/users/{userId}:
 *   get:
 *     summary: 获取用户公开资料
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: 用户ID
 *     responses:
 *       200:
 *         description: 获取成功
 *       404:
 *         description: 用户不存在
 */
router.get('/:userId',
  validateRequest(Joi.object({
    userId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  userController.getPublicProfile
);

module.exports = router;
