const User = require('../models/User');
const Tag = require('../models/Tag');
const AIKnowledgeBase = require('../models/AIKnowledgeBase');
const { encrypt, decrypt } = require('../utils/encryption');
const logger = require('../utils/logger');
const { BusinessError, NotFoundError } = require('../middleware/error.middleware');

class UserService {
  /**
   * 获取用户详细信息
   * @param {string} userId 用户ID
   * @returns {Object} 用户信息
   */
  async getUserProfile(userId) {
    const user = await User.findById(userId)
      .populate('tags.tagId', 'name color icon category')
      .select('-verification.idNumber'); // 排除敏感信息

    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    return user;
  }

  /**
   * 更新用户资料
   * @param {string} userId 用户ID
   * @param {Object} profileData 资料数据
   * @returns {Object} 更新后的用户信息
   */
  async updateProfile(userId, profileData) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    // 更新基础资料
    if (profileData.profile) {
      // 检查昵称唯一性
      if (profileData.profile.nickname && profileData.profile.nickname !== user.profile.nickname) {
        const nicknameExists = await User.isNicknameExists(profileData.profile.nickname, userId);
        if (nicknameExists) {
          throw new BusinessError('昵称已被使用，请选择其他昵称');
        }
      }

      // 安全地更新profile，特别处理嵌套对象
      Object.keys(profileData.profile).forEach(key => {
        if (key === 'location' && profileData.profile.location) {
          // 特殊处理location对象
          user.profile.location = {
            ...user.profile.location,
            ...profileData.profile.location
          };
        } else {
          user.profile[key] = profileData.profile[key];
        }
      });
    }

    // 更新标签
    if (profileData.tags && Array.isArray(profileData.tags)) {
      const tagPromises = profileData.tags.map(async (tagData) => {
        let tag;
        
        if (tagData.tagId) {
          // 使用现有标签
          tag = await Tag.findById(tagData.tagId);
          if (tag) {
            await Tag.incrementUsage(tag._id);
          }
        } else {
          // 创建或查找标签
          tag = await Tag.findOne({ name: tagData.name });
          
          if (!tag) {
            tag = new Tag({
              name: tagData.name,
              color: tagData.color || '#007AFF',
              category: 'other',
              createdBy: userId
            });
            await tag.save();
          } else {
            await Tag.incrementUsage(tag._id);
          }
        }

        return {
          tagId: tag._id,
          name: tag.name,
          color: tag.color,
          isDefault: tag.isSystem
        };
      });

      user.tags = await Promise.all(tagPromises);
    }

    user.updatedAt = new Date();
    await user.save();

    // 返回更新后的用户信息
    return await this.getUserProfile(userId);
  }

  /**
   * 更新名片信息
   * @param {string} userId 用户ID
   * @param {Object} cardData 名片数据
   * @returns {Object} 更新后的名片信息
   */
  async updateBusinessCard(userId, cardData) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    user.businessCard = {
      ...user.businessCard,
      ...cardData
    };

    user.updatedAt = new Date();
    await user.save();

    logger.info('用户更新名片信息:', { userId, company: cardData.company });

    return user.businessCard;
  }

  /**
   * 实名认证
   * @param {string} userId 用户ID
   * @param {Object} verificationData 认证数据
   * @returns {Object} 认证结果
   */
  async submitVerification(userId, verificationData) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    if (user.verification.isVerified) {
      throw new BusinessError('用户已完成实名认证');
    }

    // 加密身份证号
    const encryptedIdNumber = encrypt(verificationData.idNumber);

    user.verification = {
      isVerified: false, // 需要审核
      realName: verificationData.realName,
      idNumber: encryptedIdNumber,
      verificationDoc: JSON.stringify({
        idCardFront: verificationData.idCardFront,
        idCardBack: verificationData.idCardBack
      }),
      verifiedAt: null
    };

    user.updatedAt = new Date();
    await user.save();

    logger.info('用户提交实名认证:', { 
      userId, 
      realName: verificationData.realName 
    });

    return {
      status: 'pending',
      message: '认证材料已提交，请等待审核'
    };
  }

  /**
   * 获取用户设置
   * @param {string} userId 用户ID
   * @returns {Object} 用户设置
   */
  async getUserSettings(userId) {
    const user = await User.findById(userId)
      .select('privacy aiSettings');

    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    return {
      privacy: user.privacy,
      aiSettings: user.aiSettings
    };
  }

  /**
   * 更新隐私设置
   * @param {string} userId 用户ID
   * @param {Object} privacySettings 隐私设置
   * @returns {Object} 更新后的设置
   */
  async updatePrivacySettings(userId, privacySettings) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    user.privacy = {
      ...user.privacy,
      ...privacySettings
    };

    user.updatedAt = new Date();
    await user.save();

    logger.info('用户更新隐私设置:', { userId, settings: privacySettings });

    return user.privacy;
  }

  /**
   * 更新AI设置
   * @param {string} userId 用户ID
   * @param {Object} aiSettings AI设置
   * @returns {Object} 更新后的设置
   */
  async updateAISettings(userId, aiSettings) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    user.aiSettings = {
      ...user.aiSettings,
      ...aiSettings
    };

    user.updatedAt = new Date();
    await user.save();

    logger.info('用户更新AI设置:', { userId, settings: aiSettings });

    return user.aiSettings;
  }

  /**
   * 设置预设问题
   * @param {string} userId 用户ID
   * @param {Array} questions 预设问题列表
   * @returns {Object} 更新结果
   */
  async setPresetQuestions(userId, questions) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    user.aiSettings.presetQuestions = questions;
    user.updatedAt = new Date();
    await user.save();

    // 同时更新知识库
    const knowledgeBase = await AIKnowledgeBase.findOne({ userId });
    if (knowledgeBase) {
      // 将预设问题添加到知识库
      questions.forEach(q => {
        const existingEntry = knowledgeBase.entries.find(entry => 
          entry.question === q.question
        );
        
        if (!existingEntry) {
          knowledgeBase.entries.push({
            category: 'personal_info',
            question: q.question,
            answer: q.answer,
            keywords: [q.question.split(' ')[0]], // 简单提取关键词
            priority: 1
          });
        }
      });

      await knowledgeBase.save();
    }

    logger.info('用户设置预设问题:', { userId, count: questions.length });

    return {
      count: questions.length,
      message: '预设问题设置成功'
    };
  }

  /**
   * 获取用户统计信息
   * @param {string} userId 用户ID
   * @returns {Object} 统计信息
   */
  async getUserStats(userId) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    // 这里可以添加更多统计信息的查询
    const Friendship = require('../models/Friendship');
    const Message = require('../models/Message');

    const [friendCount, messageCount] = await Promise.all([
      Friendship.countDocuments({
        $or: [
          { userId, status: 'accepted' },
          { friendId: userId, status: 'accepted' }
        ]
      }),
      Message.countDocuments({ senderId: userId })
    ]);

    return {
      profile: {
        completeness: this._calculateProfileCompleteness(user),
        isVerified: user.verification.isVerified
      },
      social: {
        friendCount,
        messageCount
      },
      tags: {
        count: user.tags.length
      },
      account: {
        status: user.status,
        createdAt: user.createdAt,
        lastActiveAt: user.lastActiveAt
      }
    };
  }

  /**
   * 搜索用户（公开信息）
   * @param {string} currentUserId 当前用户ID
   * @param {Object} searchParams 搜索参数
   * @returns {Object} 搜索结果
   */
  async searchUsers(currentUserId, searchParams) {
    const {
      keyword,
      tags,
      location,
      gender,
      ageMin,
      ageMax,
      page = 1,
      limit = 20
    } = searchParams;

    // 排除当前用户和已屏蔽的用户
    const excludeUserIds = [currentUserId];

    // 构建搜索选项
    const searchOptions = {
      keyword,
      tags: tags ? tags.split(',') : undefined,
      location,
      gender,
      ageMin,
      ageMax,
      page,
      limit,
      excludeUserIds
    };

    const result = await User.searchUsers({}, searchOptions);

    // 处理搜索结果，添加更多信息
    const processedUsers = result.users.map(user => ({
      _id: user._id,
      profile: {
        nickname: user.profile.nickname,
        avatar: user.profile.avatar,
        gender: user.profile.gender,
        age: user.profile.age,
        bio: user.profile.bio,
        occupation: user.profile.occupation,
        industry: user.profile.industry,
        location: user.profile.location
      },
      tags: user.tags || [],
      verification: {
        isVerified: user.verification?.isVerified || false
      }
    }));

    logger.info('用户搜索:', { 
      userId: currentUserId, 
      keyword, 
      resultCount: processedUsers.length 
    });

    return {
      users: processedUsers,
      total: result.total,
      page: parseInt(page),
      limit: parseInt(limit),
      hasMore: result.total > page * limit
    };
  }

  /**
   * 计算资料完整度
   * @param {Object} user 用户对象
   * @returns {number} 完整度百分比
   * @private
   */
  _calculateProfileCompleteness(user) {
    let completedFields = 0;
    const totalFields = 10;

    if (user.profile.nickname) completedFields++;
    if (user.profile.avatar) completedFields++;
    if (user.profile.gender && user.profile.gender !== 'unknown') completedFields++;
    if (user.profile.age) completedFields++;
    if (user.profile.bio) completedFields++;
    if (user.profile.occupation) completedFields++;
    if (user.profile.location?.city) completedFields++;
    if (user.tags && user.tags.length > 0) completedFields++;
    if (user.businessCard?.company) completedFields++;
    if (user.verification.isVerified) completedFields++;

    return Math.round((completedFields / totalFields) * 100);
  }

  /**
   * 删除用户账户（软删除）
   * @param {string} userId 用户ID
   * @returns {Object} 删除结果
   */
  async deleteAccount(userId) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    // 标记账户为非激活状态
    user.status = 'inactive';
    user.updatedAt = new Date();
    await user.save();

    logger.info('用户删除账户:', { userId });

    return {
      message: '账户已删除'
    };
  }

  /**
   * 检查昵称是否存在
   * @param {string} nickname 昵称
   * @param {string} excludeUserId 排除的用户ID（用于编辑时排除自己）
   * @returns {boolean} 是否存在
   */
  async checkNicknameExists(nickname, excludeUserId) {
    return await User.isNicknameExists(nickname, excludeUserId);
  }

  /**
   * 获取用户标签
   * @param {string} userId 用户ID
   * @returns {Array} 用户标签列表
   */
  async getUserTags(userId) {
    const user = await User.findById(userId)
      .populate('tags.tagId', 'name color icon category')
      .select('tags');
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    // 转换为前端需要的格式
    return user.tags.map(tag => ({
      id: tag.tagId ? tag.tagId._id.toString() : `custom_${tag.name}`,
      name: tag.name,
      color: tag.color,
      type: tag.tagId ? (tag.tagId.category === 'system' ? 'system' : 'custom') : 'custom'
    }));
  }

  /**
   * 更新用户标签
   * @param {string} userId 用户ID
   * @param {Array} tags 标签数据
   * @returns {Array} 更新后的标签列表
   */
  async updateUserTags(userId, tags) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    if (!Array.isArray(tags)) {
      throw new BusinessError('标签数据格式错误');
    }

    if (tags.length > 8) {
      throw new BusinessError('最多只能选择8个标签');
    }

    // 处理标签数据
    const tagPromises = tags.map(async (tagData) => {
      let tag;
      
      // 如果是自定义标签（ID以custom_开头）
      if (tagData.id && tagData.id.startsWith('custom_')) {
        // 查找或创建自定义标签
        tag = await Tag.findOne({ name: tagData.name });
        
        if (!tag) {
          tag = new Tag({
            name: tagData.name,
            color: tagData.color || '#007AFF',
            category: 'custom',
            isSystem: false,
            createdBy: userId
          });
          await tag.save();
        } else {
          await Tag.incrementUsage(tag._id);
        }
      } else {
        // 使用现有系统标签
        tag = await Tag.findById(tagData.id);
        if (tag) {
          await Tag.incrementUsage(tag._id);
        } else {
          throw new BusinessError(`标签不存在: ${tagData.name}`);
        }
      }

      return {
        tagId: tag._id,
        name: tag.name,
        color: tag.color,
        isDefault: tag.isSystem
      };
    });

    user.tags = await Promise.all(tagPromises);
    await user.save();

    logger.info('用户标签更新:', { userId, tagCount: user.tags.length });

    // 返回更新后的标签列表
    return this.getUserTags(userId);
  }
}

module.exports = new UserService();
