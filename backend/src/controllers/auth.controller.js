const authService = require('../services/auth.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class AuthController {
  /**
   * 微信小程序登录
   */
  login = asyncErrorHandler(async (req, res) => {
    const { code, userInfo } = req.body;

    logger.info('用户尝试登录:', { 
      code: code?.substring(0, 10) + '...',
      nickname: userInfo?.nickName 
    });

    const result = await authService.wechatLogin(code, userInfo);

    sendSuccessResponse(res, result, '登录成功');
  });

  /**
   * 刷新访问令牌
   */
  refreshToken = asyncErrorHandler(async (req, res) => {
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 401,
        message: '刷新令牌缺失'
      });
    }

    const refreshToken = authHeader.replace('Bearer ', '');
    
    logger.info('用户刷新令牌');

    const tokens = await authService.refreshToken(refreshToken);

    sendSuccessResponse(res, tokens, '令牌刷新成功');
  });

  /**
   * 退出登录
   */
  logout = asyncErrorHandler(async (req, res) => {
    const accessToken = req.header('Authorization')?.replace('Bearer ', '');
    const refreshToken = req.body.refreshToken;
    const userId = req.userId;

    logger.info('用户退出登录:', { userId });

    await authService.logout(accessToken, refreshToken, userId);

    sendSuccessResponse(res, null, '退出成功');
  });

  /**
   * 验证令牌状态
   */
  verifyToken = asyncErrorHandler(async (req, res) => {
    // 如果到达这里，说明认证中间件已经验证成功
    const user = req.user;

    sendSuccessResponse(res, {
      user: {
        id: user._id,
        profile: user.profile,
        status: user.status,
        lastActiveAt: user.lastActiveAt
      },
      isValid: true
    }, '令牌有效');
  });

  /**
   * 获取当前用户信息
   */
  getCurrentUser = asyncErrorHandler(async (req, res) => {
    const user = req.user;

    sendSuccessResponse(res, {
      id: user._id,
      openId: user.openId,
      profile: user.profile,
      tags: user.tags,
      verification: user.verification,
      businessCard: user.businessCard,
      privacy: user.privacy,
      aiSettings: user.aiSettings,
      status: user.status,
      lastActiveAt: user.lastActiveAt,
      createdAt: user.createdAt
    }, '获取用户信息成功');
  });
}

module.exports = new AuthController();
