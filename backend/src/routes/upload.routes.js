const express = require('express');
const uploadController = require('../controllers/upload.controller');
const { uploadLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

/**
 * @swagger
 * /api/v1/upload/config:
 *   get:
 *     summary: 获取上传配置信息
 *     tags: [Upload]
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
 *                     maxFileSize:
 *                       type: number
 *                       description: 最大文件大小（字节）
 *                     allowedImageTypes:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: 支持的图片类型
 *                     maxFiles:
 *                       type: number
 *                       description: 最大文件数量
 */
router.get('/config', uploadController.getUploadConfig);

/**
 * @swagger
 * /api/v1/upload/image:
 *   post:
 *     summary: 上传图片
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: 图片文件
 *               type:
 *                 type: string
 *                 enum: [general, chat, verification]
 *                 default: general
 *                 description: 图片类型
 *     responses:
 *       200:
 *         description: 上传成功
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
 *                     url:
 *                       type: string
 *                       description: 图片URL
 *                     thumbnail:
 *                       type: string
 *                       description: 缩略图URL
 *                     filename:
 *                       type: string
 *                       description: 文件名
 *                     size:
 *                       type: number
 *                       description: 文件大小
 *                     width:
 *                       type: number
 *                       description: 图片宽度
 *                     height:
 *                       type: number
 *                       description: 图片高度
 *       400:
 *         description: 上传失败
 *       429:
 *         description: 上传过于频繁
 */
router.post('/image',
  uploadLimiter,
  uploadController.uploadImage
);

/**
 * @swagger
 * /api/v1/upload/avatar:
 *   post:
 *     summary: 上传头像
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - avatar
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: 头像文件（JPEG/PNG，会自动裁剪为200x200）
 *     responses:
 *       200:
 *         description: 头像上传成功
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
 *                     url:
 *                       type: string
 *                       description: 头像URL
 *                     filename:
 *                       type: string
 *                     size:
 *                       type: number
 *                     width:
 *                       type: number
 *                       example: 200
 *                     height:
 *                       type: number
 *                       example: 200
 *       400:
 *         description: 上传失败
 */
router.post('/avatar',
  uploadLimiter,
  uploadController.uploadAvatar
);

/**
 * @swagger
 * /api/v1/upload/chat/image:
 *   post:
 *     summary: 上传聊天图片
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - image
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: 聊天图片文件
 *     responses:
 *       200:
 *         description: 上传成功
 *       400:
 *         description: 上传失败
 */
router.post('/chat/image',
  uploadLimiter,
  uploadController.uploadChatImage
);

/**
 * @swagger
 * /api/v1/upload/verification:
 *   post:
 *     summary: 上传认证文档
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - files
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: 认证文档文件（最多5个）
 *     responses:
 *       200:
 *         description: 上传成功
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
 *                       url:
 *                         type: string
 *                       filename:
 *                         type: string
 *                       originalName:
 *                         type: string
 *                       size:
 *                         type: number
 *       400:
 *         description: 上传失败
 */
router.post('/verification',
  uploadLimiter,
  uploadController.uploadVerificationDocuments
);

/**
 * @swagger
 * /api/v1/upload/delete:
 *   delete:
 *     summary: 删除文件
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fileUrl
 *             properties:
 *               fileUrl:
 *                 type: string
 *                 description: 要删除的文件URL
 *     responses:
 *       200:
 *         description: 删除成功
 *       400:
 *         description: 删除失败
 */
router.delete('/delete', uploadController.deleteFile);

module.exports = router;
