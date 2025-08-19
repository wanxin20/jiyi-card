const tagService = require('../services/tag.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class TagController {
  /**
   * 获取热门标签
   */
  getPopularTags = asyncErrorHandler(async (req, res) => {
    const { category, limit = 20 } = req.query;

    const tags = await tagService.getPopularTags(category, parseInt(limit));

    sendSuccessResponse(res, tags, '获取热门标签成功');
  });

  /**
   * 获取系统标签
   */
  getSystemTags = asyncErrorHandler(async (req, res) => {
    const { category } = req.query;

    const tags = await tagService.getSystemTags(category);

    sendSuccessResponse(res, tags, '获取系统标签成功');
  });

  /**
   * 搜索标签
   */
  searchTags = asyncErrorHandler(async (req, res) => {
    const { keyword, category, page = 1, limit = 50 } = req.query;

    const result = await tagService.searchTags(keyword, {
      category,
      page: parseInt(page),
      limit: parseInt(limit)
    });

    sendSuccessResponse(res, result, '搜索完成');
  });

  /**
   * 创建自定义标签
   */
  createTag = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const tagData = req.body;

    const tag = await tagService.createCustomTag(userId, tagData);

    sendSuccessResponse(res, tag, '标签创建成功', 201);
  });

  /**
   * 获取用户的自定义标签
   */
  getUserTags = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;

    const tags = await tagService.getUserCustomTags(userId);

    sendSuccessResponse(res, tags, '获取用户标签成功');
  });

  /**
   * 更新标签
   */
  updateTag = asyncErrorHandler(async (req, res) => {
    const { tagId } = req.params;
    const userId = req.userId;
    const updateData = req.body;

    const tag = await tagService.updateTag(tagId, userId, updateData);

    sendSuccessResponse(res, tag, '标签更新成功');
  });

  /**
   * 删除标签
   */
  deleteTag = asyncErrorHandler(async (req, res) => {
    const { tagId } = req.params;
    const userId = req.userId;

    const result = await tagService.deleteTag(tagId, userId);

    sendSuccessResponse(res, result, '标签删除成功');
  });

  /**
   * 获取标签分类统计
   */
  getCategoryStats = asyncErrorHandler(async (req, res) => {
    const stats = await tagService.getCategoryStats();

    sendSuccessResponse(res, stats, '获取分类统计成功');
  });

  /**
   * 获取标签详情
   */
  getTagDetail = asyncErrorHandler(async (req, res) => {
    const { tagId } = req.params;

    const tag = await tagService.getTagDetail(tagId);

    sendSuccessResponse(res, tag, '获取标签详情成功');
  });

  /**
   * 获取推荐标签
   */
  getRecommendedTags = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { limit = 10 } = req.query;

    const tags = await tagService.getRecommendedTags(userId, parseInt(limit));

    sendSuccessResponse(res, tags, '获取推荐标签成功');
  });

  /**
   * 批量创建系统标签（管理员功能）
   */
  createSystemTags = asyncErrorHandler(async (req, res) => {
    const { tags } = req.body;

    // 这里应该有管理员权限验证
    const result = await tagService.createSystemTags(tags);

    sendSuccessResponse(res, result, '批量创建系统标签完成');
  });
}

module.exports = new TagController();
