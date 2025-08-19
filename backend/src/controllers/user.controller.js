const userService = require('../services/user.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class UserController {
  /**
   * 获取用户资料
   */
  getProfile = asyncErrorHandler(async (req, res) => {
    const userId = req.params.userId || req.userId;
    
    const userProfile = await userService.getUserProfile(userId);
    
    sendSuccessResponse(res, userProfile, '获取用户资料成功');
  });

  /**
   * 更新用户资料
   */
  updateProfile = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const profileData = req.body;

    logger.info('用户更新资料:', { userId, fields: Object.keys(profileData) });

    const updatedProfile = await userService.updateProfile(userId, profileData);

    sendSuccessResponse(res, updatedProfile, '资料更新成功');
  });

  /**
   * 更新名片信息
   */
  updateBusinessCard = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const cardData = req.body;

    const businessCard = await userService.updateBusinessCard(userId, cardData);

    sendSuccessResponse(res, businessCard, '名片信息更新成功');
  });

  /**
   * 提交实名认证
   */
  submitVerification = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const verificationData = req.body;

    const result = await userService.submitVerification(userId, verificationData);

    sendSuccessResponse(res, result, '认证材料提交成功');
  });

  /**
   * 获取用户设置
   */
  getSettings = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;

    const settings = await userService.getUserSettings(userId);

    sendSuccessResponse(res, settings, '获取设置成功');
  });

  /**
   * 更新隐私设置
   */
  updatePrivacySettings = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const privacySettings = req.body;

    const updatedSettings = await userService.updatePrivacySettings(userId, privacySettings);

    sendSuccessResponse(res, updatedSettings, '隐私设置更新成功');
  });

  /**
   * 更新AI设置
   */
  updateAISettings = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const aiSettings = req.body;

    const updatedSettings = await userService.updateAISettings(userId, aiSettings);

    sendSuccessResponse(res, updatedSettings, 'AI设置更新成功');
  });

  /**
   * 设置预设问题
   */
  setPresetQuestions = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { questions } = req.body;

    const result = await userService.setPresetQuestions(userId, questions);

    sendSuccessResponse(res, result, '预设问题设置成功');
  });

  /**
   * 获取用户统计信息
   */
  getStats = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;

    const stats = await userService.getUserStats(userId);

    sendSuccessResponse(res, stats, '获取统计信息成功');
  });

  /**
   * 搜索用户
   */
  searchUsers = asyncErrorHandler(async (req, res) => {
    const currentUserId = req.userId;
    const searchParams = req.query;

    const result = await userService.searchUsers(currentUserId, searchParams);

    sendSuccessResponse(res, result, '搜索完成');
  });

  /**
   * 获取其他用户的公开资料
   */
  getPublicProfile = asyncErrorHandler(async (req, res) => {
    const { userId } = req.params;
    const currentUserId = req.userId;

    // 检查是否为用户本人
    if (userId === currentUserId.toString()) {
      return this.getProfile(req, res);
    }

    const userProfile = await userService.getUserProfile(userId);

    // 只返回公开信息
    const publicProfile = {
      id: userProfile._id,
      profile: {
        nickname: userProfile.profile.nickname,
        avatar: userProfile.profile.avatar,
        gender: userProfile.profile.gender,
        age: userProfile.profile.age,
        bio: userProfile.profile.bio,
        occupation: userProfile.profile.occupation,
        location: userProfile.privacy.showLocation ? userProfile.profile.location : null
      },
      tags: userProfile.tags,
      businessCard: userProfile.privacy.showBusinessCard ? userProfile.businessCard : null,
      verification: {
        isVerified: userProfile.verification.isVerified
      }
    };

    sendSuccessResponse(res, publicProfile, '获取用户资料成功');
  });

  /**
   * 删除账户
   */
  deleteAccount = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;

    const result = await userService.deleteAccount(userId);

    sendSuccessResponse(res, result, '账户删除成功');
  });

  /**
   * 检查昵称是否可用
   */
  checkNickname = asyncErrorHandler(async (req, res) => {
    const { nickname } = req.query;
    const userId = req.userId; // 当前用户ID，用于排除自己

    if (!nickname) {
      return res.status(400).json({
        code: 400,
        message: '昵称不能为空'
      });
    }

    const isExists = await userService.checkNicknameExists(nickname, userId);

    sendSuccessResponse(res, {
      nickname,
      isAvailable: !isExists,
      message: isExists ? '昵称已被使用' : '昵称可用'
    }, '昵称检查完成');
  });

  /**
   * 设置初始用户名（仅供新用户使用）
   */
  setInitialNickname = asyncErrorHandler(async (req, res) => {
    const { nickname } = req.body;
    const userId = req.userId;

    if (!nickname || !nickname.trim()) {
      return res.status(400).json({
        code: 400,
        message: '用户名不能为空'
      });
    }

    const trimmedNickname = nickname.trim();

    // 检查用户名长度
    if (trimmedNickname.length < 2 || trimmedNickname.length > 20) {
      return res.status(400).json({
        code: 400,
        message: '用户名长度必须在2-20个字符之间'
      });
    }

    // 检查用户名是否已被占用
    const isExists = await userService.checkNicknameExists(trimmedNickname);
    if (isExists) {
      return res.status(400).json({
        code: 400,
        message: '该用户名已被占用，请换一个试试'
      });
    }

    // 更新用户名
    const updatedUser = await userService.updateUserProfile(userId, {
      profile: {
        nickname: trimmedNickname
      }
    });

    sendSuccessResponse(res, {
      user: updatedUser
    }, '用户名设置成功');
  });

  /**
   * 获取用户标签
   */
  getProfileTags = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;

    const tags = await userService.getUserTags(userId);

    sendSuccessResponse(res, tags, '获取用户标签成功');
  });

  /**
   * 更新用户标签
   */
  updateProfileTags = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { tags } = req.body;

    if (!Array.isArray(tags)) {
      return res.status(400).json({
        code: 400,
        message: '标签数据格式错误'
      });
    }

    if (tags.length > 8) {
      return res.status(400).json({
        code: 400,
        message: '最多只能选择8个标签'
      });
    }

    const updatedTags = await userService.updateUserTags(userId, tags);

    sendSuccessResponse(res, updatedTags, '标签更新成功');
  });
}

module.exports = new UserController();
