const express = require('express');
const tagController = require('../controllers/tag.controller');
const { validateRequest, tagSchemas, commonSchemas } = require('../middleware/validation.middleware');
const { searchLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

/**
 * @swagger
 * /api/v1/tags/popular:
 *   get:
 *     summary: 获取热门标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [interest, skill, personality, location, occupation, other]
 *         description: 标签分类
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           default: 20
 *         description: 返回数量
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
 *                       category:
 *                         type: string
 *                       color:
 *                         type: string
 *                       icon:
 *                         type: string
 *                       usageCount:
 *                         type: number
 */
router.get('/popular', tagController.getPopularTags);

/**
 * @swagger
 * /api/v1/tags/system:
 *   get:
 *     summary: 获取系统标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [interest, skill, personality, location, occupation, other]
 *         description: 标签分类
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/system', tagController.getSystemTags);

/**
 * @swagger
 * /api/v1/tags/search:
 *   get:
 *     summary: 搜索标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: keyword
 *         required: true
 *         schema:
 *           type: string
 *         description: 搜索关键词
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: 标签分类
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
 *           default: 50
 *         description: 每页数量
 *     responses:
 *       200:
 *         description: 搜索成功
 *       429:
 *         description: 请求过于频繁
 */
router.get('/search',
  searchLimiter,
  validateRequest(tagSchemas.searchTags, 'query'),
  tagController.searchTags
);

/**
 * @swagger
 * /api/v1/tags/recommended:
 *   get:
 *     summary: 获取推荐标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: number
 *           default: 10
 *         description: 推荐数量
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/recommended', tagController.getRecommendedTags);

/**
 * @swagger
 * /api/v1/tags/stats:
 *   get:
 *     summary: 获取标签分类统计
 *     tags: [Tag]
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
 *                       category:
 *                         type: string
 *                       count:
 *                         type: number
 *                       totalUsage:
 *                         type: number
 */
router.get('/stats', tagController.getCategoryStats);

/**
 * @swagger
 * /api/v1/tags/my:
 *   get:
 *     summary: 获取用户的自定义标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 */
router.get('/my', tagController.getUserTags);

/**
 * @swagger
 * /api/v1/tags:
 *   post:
 *     summary: 创建自定义标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 20
 *               category:
 *                 type: string
 *                 enum: [interest, skill, personality, location, occupation, other]
 *                 default: other
 *               color:
 *                 type: string
 *                 pattern: ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$
 *                 default: "#007AFF"
 *               icon:
 *                 type: string
 *                 maxLength: 10
 *                 default: "🏷️"
 *               description:
 *                 type: string
 *                 maxLength: 100
 *     responses:
 *       201:
 *         description: 创建成功
 *       409:
 *         description: 标签已存在
 */
router.post('/',
  validateRequest(tagSchemas.createTag),
  tagController.createTag
);

/**
 * @swagger
 * /api/v1/tags/{tagId}:
 *   get:
 *     summary: 获取标签详情
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tagId
 *         required: true
 *         schema:
 *           type: string
 *         description: 标签ID
 *     responses:
 *       200:
 *         description: 获取成功
 *       404:
 *         description: 标签不存在
 */
router.get('/:tagId', tagController.getTagDetail);

/**
 * @swagger
 * /api/v1/tags/{tagId}:
 *   put:
 *     summary: 更新自定义标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tagId
 *         required: true
 *         schema:
 *           type: string
 *         description: 标签ID
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 20
 *               category:
 *                 type: string
 *                 enum: [interest, skill, personality, location, occupation, other]
 *               color:
 *                 type: string
 *                 pattern: ^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$
 *               icon:
 *                 type: string
 *                 maxLength: 10
 *               description:
 *                 type: string
 *                 maxLength: 100
 *     responses:
 *       200:
 *         description: 更新成功
 *       403:
 *         description: 无权限修改
 *       404:
 *         description: 标签不存在
 */
router.put('/:tagId', tagController.updateTag);

/**
 * @swagger
 * /api/v1/tags/{tagId}:
 *   delete:
 *     summary: 删除自定义标签
 *     tags: [Tag]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tagId
 *         required: true
 *         schema:
 *           type: string
 *         description: 标签ID
 *     responses:
 *       200:
 *         description: 删除成功
 *       403:
 *         description: 无权限删除
 *       404:
 *         description: 标签不存在
 */
router.delete('/:tagId', tagController.deleteTag);

/**
 * @swagger
 * /api/v1/tags/system/batch:
 *   post:
 *     summary: 批量创建系统标签（管理员功能）
 *     tags: [Tag]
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
 *                 items:
 *                   type: object
 *                   required:
 *                     - name
 *                   properties:
 *                     name:
 *                       type: string
 *                     category:
 *                       type: string
 *                     color:
 *                       type: string
 *                     icon:
 *                       type: string
 *                     description:
 *                       type: string
 *     responses:
 *       200:
 *         description: 批量创建完成
 */
router.post('/system/batch', tagController.createSystemTags);

module.exports = router;
