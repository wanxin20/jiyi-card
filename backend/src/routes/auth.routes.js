const express = require('express');
const authController = require('../controllers/auth.controller');
const { authMiddleware } = require('../middleware/auth.middleware');
const { validateRequest, userSchemas } = require('../middleware/validation.middleware');
const { loginLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: 微信小程序登录
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - userInfo
 *             properties:
 *               code:
 *                 type: string
 *                 description: 微信登录临时凭证
 *               userInfo:
 *                 type: object
 *                 properties:
 *                   nickName:
 *                     type: string
 *                     description: 用户昵称
 *                   avatarUrl:
 *                     type: string
 *                     description: 头像URL
 *                   gender:
 *                     type: number
 *                     description: 性别 0-未知 1-男 2-女
 *                   city:
 *                     type: string
 *                     description: 城市
 *                   province:
 *                     type: string
 *                     description: 省份
 *                   country:
 *                     type: string
 *                     description: 国家
 *     responses:
 *       200:
 *         description: 登录成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code:
 *                   type: number
 *                   example: 200
 *                 message:
 *                   type: string
 *                   example: 登录成功
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         openId:
 *                           type: string
 *                         profile:
 *                           type: object
 *                         isNewUser:
 *                           type: boolean
 *                     accessToken:
 *                       type: string
 *                     refreshToken:
 *                       type: string
 *                     expiresIn:
 *                       type: string
 *       401:
 *         description: 登录失败
 *       429:
 *         description: 请求过于频繁
 */
router.post('/login', 
  loginLimiter,
  validateRequest(userSchemas.wechatLogin),
  authController.login
);

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     summary: 刷新访问令牌
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 刷新成功
 *       401:
 *         description: 刷新令牌无效
 */
router.post('/refresh', authController.refreshToken);

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: 退出登录
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: 刷新令牌
 *     responses:
 *       200:
 *         description: 退出成功
 */
router.post('/logout', authMiddleware, authController.logout);

/**
 * @swagger
 * /api/v1/auth/verify:
 *   get:
 *     summary: 验证令牌状态
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 令牌有效
 *       401:
 *         description: 令牌无效
 */
router.get('/verify', authMiddleware, authController.verifyToken);

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: 获取当前用户信息
 *     tags: [Auth]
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
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     profile:
 *                       type: object
 *                     tags:
 *                       type: array
 *                     verification:
 *                       type: object
 *                     businessCard:
 *                       type: object
 *       401:
 *         description: 需要登录
 */
router.get('/me', authMiddleware, authController.getCurrentUser);

module.exports = router;
