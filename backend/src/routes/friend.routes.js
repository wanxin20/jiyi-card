const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { validateRequest, friendSchemas } = require('../middleware/validation.middleware');
const { friendRequestLimiter, searchLimiter } = require('../middleware/rateLimit.middleware');
const friendController = require('../controllers/friend.controller');

/**
 * @swagger
 * tags:
 *   name: Friends
 *   description: 好友管理相关接口
 */

/**
 * @swagger
 * /api/v1/friends/search:
 *   get:
 *     summary: 搜索用户
 *     tags: [Friends]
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
 *           type: integer
 *         description: 最小年龄
 *       - in: query
 *         name: ageMax
 *         schema:
 *           type: integer
 *         description: 最大年龄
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
 *     responses:
 *       200:
 *         description: 搜索成功
 *       422:
 *         description: 参数验证失败
 */
router.get('/search',
  searchLimiter,
  validateRequest(friendSchemas.searchUsers, 'query'),
  friendController.searchUsers
);

/**
 * @swagger
 * /api/v1/friends/requests:
 *   get:
 *     summary: 获取好友请求列表
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [sent, received]
 *         description: 请求类型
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
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/requests',
  friendController.getFriendRequests
);

/**
 * @swagger
 * /api/v1/friends/requests:
 *   post:
 *     summary: 发送好友请求
 *     tags: [Friends]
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
 *                 description: 请求消息
 *     responses:
 *       201:
 *         description: 发送成功
 *       422:
 *         description: 参数验证失败
 *       429:
 *         description: 请求过于频繁
 */
router.post('/requests',
  friendRequestLimiter,
  validateRequest(friendSchemas.sendFriendRequest),
  friendController.sendFriendRequest
);

/**
 * @swagger
 * /api/v1/friends/requests/{requestId}:
 *   patch:
 *     summary: 处理好友请求
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: requestId
 *         required: true
 *         schema:
 *           type: string
 *         description: 请求ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [accept, reject]
 *                 description: 操作类型
 *               message:
 *                 type: string
 *                 description: 回复消息
 *     responses:
 *       200:
 *         description: 处理成功
 *       422:
 *         description: 参数验证失败
 */
router.patch('/requests/:requestId',
  validateRequest(Joi.object({
    requestId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(friendSchemas.handleFriendRequest),
  friendController.handleFriendRequest
);

/**
 * @swagger
 * /api/v1/friends:
 *   get:
 *     summary: 获取好友列表
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/',
  friendController.getFriends
);

/**
 * @swagger
 * /api/v1/friends/{friendId}/remark:
 *   patch:
 *     summary: 更新好友备注
 *     tags: [Friends]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: friendId
 *         required: true
 *         schema:
 *           type: string
 *         description: 好友ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nickname:
 *                 type: string
 *                 description: 备注昵称
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: 标签
 *               notes:
 *                 type: string
 *                 description: 备注
 *     responses:
 *       200:
 *         description: 更新成功
 *       422:
 *         description: 参数验证失败
 */
router.patch('/:friendId/remark',
  validateRequest(Joi.object({
    friendId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  validateRequest(friendSchemas.updateRemark),
  friendController.updateRemark
);

/**
 * @swagger
 * /api/v1/friends/{friendId}:
 *   delete:
 *     summary: 删除好友
 *     tags: [Friends]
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
 *         description: 删除成功
 *       404:
 *         description: 好友不存在
 */
router.delete('/:friendId',
  validateRequest(Joi.object({
    friendId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式').required()
  }), 'params'),
  friendController.deleteFriend
);

module.exports = router;
