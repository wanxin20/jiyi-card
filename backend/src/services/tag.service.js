const Tag = require('../models/Tag');
const User = require('../models/User');
const logger = require('../utils/logger');
const { BusinessError, NotFoundError, ConflictError } = require('../middleware/error.middleware');

class TagService {
  /**
   * 获取热门标签
   * @param {string} category 标签分类
   * @param {number} limit 数量限制
   * @returns {Array} 热门标签列表
   */
  async getPopularTags(category = null, limit = 20) {
    const tags = await Tag.getPopularTags(category, limit);
    
    logger.info('获取热门标签:', { category, count: tags.length });
    
    return tags;
  }

  /**
   * 获取系统标签
   * @param {string} category 标签分类
   * @returns {Array} 系统标签列表
   */
  async getSystemTags(category = null) {
    const query = { 
      isSystem: true, 
      isActive: true 
    };
    
    if (category) {
      query.category = category;
    }

    const tags = await Tag.find(query)
      .sort({ usageCount: -1, name: 1 })
      .select('name category color icon usageCount description');

    return tags;
  }

  /**
   * 搜索标签
   * @param {string} keyword 搜索关键词
   * @param {Object} options 搜索选项
   * @returns {Object} 搜索结果
   */
  async searchTags(keyword, options = {}) {
    const { category, page = 1, limit = 50 } = options;

    const result = await Tag.searchTags(keyword, { category, page, limit });

    logger.info('搜索标签:', { keyword, category, count: result.tags.length });

    return result;
  }

  /**
   * 创建自定义标签
   * @param {string} userId 用户ID
   * @param {Object} tagData 标签数据
   * @returns {Object} 创建的标签
   */
  async createCustomTag(userId, tagData) {
    // 检查标签是否已存在
    const existingTag = await Tag.findOne({ 
      name: tagData.name,
      isActive: true 
    });

    if (existingTag) {
      throw new ConflictError('标签已存在');
    }

    // 创建新标签
    const tag = new Tag({
      ...tagData,
      isSystem: false,
      isActive: true,
      usageCount: 1,
      createdBy: userId
    });

    await tag.save();

    logger.info('用户创建自定义标签:', { 
      userId, 
      tagName: tagData.name,
      tagId: tag._id 
    });

    return tag;
  }

  /**
   * 获取用户的自定义标签
   * @param {string} userId 用户ID
   * @returns {Array} 用户创建的标签列表
   */
  async getUserCustomTags(userId) {
    const tags = await Tag.find({
      createdBy: userId,
      isActive: true
    })
    .sort({ createdAt: -1 })
    .select('name category color icon usageCount description createdAt');

    return tags;
  }

  /**
   * 更新标签信息
   * @param {string} tagId 标签ID
   * @param {string} userId 用户ID
   * @param {Object} updateData 更新数据
   * @returns {Object} 更新后的标签
   */
  async updateTag(tagId, userId, updateData) {
    const tag = await Tag.findById(tagId);

    if (!tag) {
      throw new NotFoundError('标签不存在');
    }

    // 只有创建者可以更新自定义标签
    if (tag.isSystem || tag.createdBy.toString() !== userId) {
      throw new BusinessError('无权限修改此标签');
    }

    // 检查新名称是否已存在
    if (updateData.name && updateData.name !== tag.name) {
      const existingTag = await Tag.findOne({
        name: updateData.name,
        isActive: true,
        _id: { $ne: tagId }
      });

      if (existingTag) {
        throw new ConflictError('标签名称已存在');
      }
    }

    // 更新标签
    Object.assign(tag, updateData);
    tag.updatedAt = new Date();
    
    await tag.save();

    logger.info('用户更新标签:', { userId, tagId, tagName: tag.name });

    return tag;
  }

  /**
   * 删除自定义标签
   * @param {string} tagId 标签ID
   * @param {string} userId 用户ID
   * @returns {Object} 删除结果
   */
  async deleteTag(tagId, userId) {
    const tag = await Tag.findById(tagId);

    if (!tag) {
      throw new NotFoundError('标签不存在');
    }

    // 只有创建者可以删除自定义标签
    if (tag.isSystem || tag.createdBy.toString() !== userId) {
      throw new BusinessError('无权限删除此标签');
    }

    // 软删除（设置为非活跃状态）
    tag.isActive = false;
    tag.updatedAt = new Date();
    await tag.save();

    // 从用户资料中移除此标签
    await User.updateMany(
      { 'tags.tagId': tagId },
      { $pull: { tags: { tagId } } }
    );

    logger.info('用户删除标签:', { userId, tagId, tagName: tag.name });

    return {
      message: '标签删除成功'
    };
  }

  /**
   * 获取标签分类统计
   * @returns {Array} 分类统计
   */
  async getCategoryStats() {
    const stats = await Tag.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalUsage: { $sum: '$usageCount' }
        }
      },
      { $sort: { totalUsage: -1 } }
    ]);

    return stats.map(stat => ({
      category: stat._id,
      count: stat.count,
      totalUsage: stat.totalUsage
    }));
  }

  /**
   * 获取标签详情
   * @param {string} tagId 标签ID
   * @returns {Object} 标签详情
   */
  async getTagDetail(tagId) {
    const tag = await Tag.findById(tagId)
      .populate('createdBy', 'profile.nickname profile.avatar');

    if (!tag || !tag.isActive) {
      throw new NotFoundError('标签不存在');
    }

    return tag;
  }

  /**
   * 批量创建系统标签（管理员功能）
   * @param {Array} tagsData 标签数据数组
   * @returns {Object} 创建结果
   */
  async createSystemTags(tagsData) {
    const createdTags = [];
    const errors = [];

    for (const tagData of tagsData) {
      try {
        const existingTag = await Tag.findOne({ name: tagData.name });
        
        if (existingTag) {
          errors.push({
            name: tagData.name,
            error: '标签已存在'
          });
          continue;
        }

        const tag = new Tag({
          ...tagData,
          isSystem: true,
          isActive: true,
          usageCount: 0
        });

        await tag.save();
        createdTags.push(tag);

      } catch (error) {
        errors.push({
          name: tagData.name,
          error: error.message
        });
      }
    }

    logger.info('批量创建系统标签:', { 
      successCount: createdTags.length,
      errorCount: errors.length 
    });

    return {
      created: createdTags,
      errors,
      successCount: createdTags.length,
      errorCount: errors.length
    };
  }

  /**
   * 获取推荐标签
   * @param {string} userId 用户ID
   * @param {number} limit 推荐数量
   * @returns {Array} 推荐标签列表
   */
  async getRecommendedTags(userId, limit = 10) {
    const user = await User.findById(userId).select('tags profile');
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    // 获取用户已有的标签ID
    const userTagIds = user.tags.map(tag => tag.tagId.toString());

    // 推荐逻辑：
    // 1. 基于用户已有标签的相关标签
    // 2. 基于用户职业的相关标签
    // 3. 热门标签

    const recommendations = [];

    // 1. 相关标签推荐
    if (user.tags.length > 0) {
      const relatedTags = await Tag.find({
        _id: { $nin: userTagIds },
        isActive: true,
        category: { $in: user.tags.map(tag => tag.category || 'other') }
      })
      .sort({ usageCount: -1 })
      .limit(Math.floor(limit * 0.6));

      recommendations.push(...relatedTags);
    }

    // 2. 职业相关标签
    if (user.profile.occupation && recommendations.length < limit) {
      const occupationTags = await Tag.find({
        _id: { $nin: userTagIds },
        isActive: true,
        $or: [
          { category: 'occupation' },
          { name: { $regex: user.profile.occupation, $options: 'i' } }
        ]
      })
      .sort({ usageCount: -1 })
      .limit(limit - recommendations.length);

      recommendations.push(...occupationTags);
    }

    // 3. 热门标签补充
    if (recommendations.length < limit) {
      const popularTags = await Tag.find({
        _id: { 
          $nin: [
            ...userTagIds,
            ...recommendations.map(tag => tag._id.toString())
          ]
        },
        isActive: true
      })
      .sort({ usageCount: -1 })
      .limit(limit - recommendations.length);

      recommendations.push(...popularTags);
    }

    return recommendations.slice(0, limit);
  }
}

module.exports = new TagService();
