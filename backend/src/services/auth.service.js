const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AIKnowledgeBase = require('../models/AIKnowledgeBase');
const { getWechatUserInfo } = require('../config/wechat');
const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');
const { BusinessError, AuthError } = require('../middleware/error.middleware');

class AuthService {
  /**
   * 微信小程序登录
   * @param {string} code 微信登录临时凭证
   * @param {Object} userInfo 用户信息
   * @returns {Object} 登录结果
   */
  async wechatLogin(code, userInfo) {
    try {
      // 获取微信用户信息
      const wechatUser = await getWechatUserInfo(code);
      
      if (!wechatUser.openId) {
        throw new AuthError('微信登录失败，无法获取用户信息');
      }

      // 查找或创建用户
      let user = await User.findOne({ openId: wechatUser.openId });
      let isNewUser = false;

      if (!user) {
        // 创建新用户
        isNewUser = true;
        
        // 生成临时唯一用户名
        const tempNickname = await this._generateTempNickname(userInfo.nickName);
        
        user = new User({
          openId: wechatUser.openId,
          unionId: wechatUser.unionId,
          profile: {
            nickname: tempNickname,
            avatar: userInfo.avatarUrl,
            gender: this._mapGender(userInfo.gender),
            location: {
              province: userInfo.province,
              city: userInfo.city,
              country: userInfo.country
            }
          },
          status: 'active'
        });

        await user.save();

        // 为新用户创建默认知识库
        try {
          await AIKnowledgeBase.createDefaultKnowledgeBase(user._id, user.profile);
        } catch (error) {
          logger.warn('创建默认知识库失败:', error);
        }

        logger.info('新用户注册:', { 
          userId: user._id, 
          openId: wechatUser.openId,
          nickname: userInfo.nickName 
        });
      } else {
        // 只更新最后活跃时间，保留用户自定义的信息
        user.lastActiveAt = new Date();
        await user.save();

        logger.info('用户登录:', { 
          userId: user._id, 
          openId: wechatUser.openId,
          nickname: userInfo.nickName 
        });
      }

      // 生成JWT令牌
      const tokens = await this._generateTokens(user._id);

      // 返回登录结果
      return {
        user: {
          id: user._id,
          openId: user.openId,
          profile: user.profile,
          isNewUser
        },
        ...tokens
      };

    } catch (error) {
      logger.error('微信登录失败:', error);
      if (error instanceof AuthError || error instanceof BusinessError) {
        throw error;
      }
      throw new AuthError('登录服务异常');
    }
  }

  /**
   * 刷新访问令牌
   * @param {string} refreshToken 刷新令牌
   * @returns {Object} 新的令牌
   */
  async refreshToken(refreshToken) {
    try {
      if (!refreshToken) {
        throw new AuthError('刷新令牌缺失');
      }

      // 验证刷新令牌
      const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
      
      if (decoded.type !== 'refresh') {
        throw new AuthError('无效的刷新令牌');
      }

      // 检查令牌是否在黑名单中
      const redisClient = getRedisClient();
      const isBlacklisted = await redisClient.get(`blacklist:${refreshToken}`);
      
      if (isBlacklisted) {
        throw new AuthError('刷新令牌已失效');
      }

      // 查找用户
      const user = await User.findById(decoded.userId);
      
      if (!user || user.status !== 'active') {
        throw new AuthError('用户不存在或已被禁用');
      }

      // 将旧的刷新令牌加入黑名单
      const oldTokenExpiry = decoded.exp - Math.floor(Date.now() / 1000);
      if (oldTokenExpiry > 0) {
        await redisClient.setex(`blacklist:${refreshToken}`, oldTokenExpiry, 'true');
      }

      // 生成新的令牌
      const tokens = await this._generateTokens(user._id);

      logger.info('令牌刷新成功:', { userId: user._id });

      return tokens;

    } catch (error) {
      logger.error('刷新令牌失败:', error);
      if (error instanceof AuthError) {
        throw error;
      }
      throw new AuthError('令牌刷新失败');
    }
  }

  /**
   * 退出登录
   * @param {string} accessToken 访问令牌
   * @param {string} refreshToken 刷新令牌
   * @param {string} userId 用户ID
   */
  async logout(accessToken, refreshToken, userId) {
    try {
      const redisClient = getRedisClient();
      
      // 将令牌加入黑名单
      const promises = [];
      
      if (accessToken) {
        const accessDecoded = jwt.decode(accessToken);
        const accessExpiry = accessDecoded.exp - Math.floor(Date.now() / 1000);
        if (accessExpiry > 0) {
          promises.push(
            redisClient.setex(`blacklist:${accessToken}`, accessExpiry, 'true')
          );
        }
      }

      if (refreshToken) {
        const refreshDecoded = jwt.decode(refreshToken);
        const refreshExpiry = refreshDecoded.exp - Math.floor(Date.now() / 1000);
        if (refreshExpiry > 0) {
          promises.push(
            redisClient.setex(`blacklist:${refreshToken}`, refreshExpiry, 'true')
          );
        }
      }

      await Promise.all(promises);

      logger.info('用户退出登录:', { userId });

    } catch (error) {
      logger.error('退出登录失败:', error);
      // 退出登录不应该失败，记录错误但不抛出异常
    }
  }

  /**
   * 验证访问令牌
   * @param {string} token 访问令牌
   * @returns {Object} 用户信息
   */
  async verifyAccessToken(token) {
    try {
      // 验证JWT
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      if (decoded.type !== 'access') {
        throw new AuthError('无效的访问令牌');
      }

      // 检查令牌是否在黑名单中
      const redisClient = getRedisClient();
      const isBlacklisted = await redisClient.get(`blacklist:${token}`);
      
      if (isBlacklisted) {
        throw new AuthError('访问令牌已失效');
      }

      // 查找用户
      const user = await User.findById(decoded.userId).select('-verification.idNumber');
      
      if (!user) {
        throw new AuthError('用户不存在');
      }

      if (user.status !== 'active') {
        throw new AuthError('账户已被禁用');
      }

      return user;

    } catch (error) {
      if (error instanceof AuthError) {
        throw error;
      }
      
      if (error.name === 'JsonWebTokenError') {
        throw new AuthError('无效的访问令牌');
      }
      
      if (error.name === 'TokenExpiredError') {
        throw new AuthError('访问令牌已过期');
      }

      throw new AuthError('令牌验证失败');
    }
  }

  /**
   * 检查令牌是否被禁用
   * @param {string} token 令牌
   * @returns {boolean} 是否被禁用
   */
  async isTokenBlacklisted(token) {
    try {
      const redisClient = getRedisClient();
      const result = await redisClient.get(`blacklist:${token}`);
      return !!result;
    } catch (error) {
      logger.error('检查令牌黑名单失败:', error);
      return false;
    }
  }

  /**
   * 生成访问令牌和刷新令牌
   * @param {string} userId 用户ID
   * @returns {Object} 令牌对象
   * @private
   */
  async _generateTokens(userId) {
    const payload = { userId, type: 'access' };
    const refreshPayload = { userId, type: 'refresh' };

    const accessToken = jwt.sign(
      payload,
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'jiyicard-backend',
        audience: 'jiyicard-app'
      }
    );

    const refreshToken = jwt.sign(
      refreshPayload,
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d',
        issuer: 'jiyicard-backend',
        audience: 'jiyicard-app'
      }
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    };
  }

  /**
   * 生成临时唯一用户名
   * @param {string} baseName 基础用户名
   * @returns {string} 唯一的临时用户名
   * @private
   */
  async _generateTempNickname(baseName) {
    const baseClean = baseName ? baseName.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').substring(0, 10) : '';
    const fallbackBase = baseClean || '微信用户';
    
    // 尝试使用原名字
    if (baseClean) {
      const exists = await User.isNicknameExists(baseClean);
      if (!exists) {
        return baseClean;
      }
    }
    
    // 如果原名字被占用，添加随机后缀
    let attempts = 0;
    while (attempts < 10) {
      const timestamp = Date.now().toString().slice(-6);
      const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
      const tempNickname = `${fallbackBase}_${timestamp}${randomNum}`;
      
      const exists = await User.isNicknameExists(tempNickname);
      if (!exists) {
        return tempNickname;
      }
      
      attempts++;
    }
    
    // 如果都失败了，使用UUID后缀
    const { v4: uuidv4 } = require('uuid');
    return `用户_${uuidv4().replace(/-/g, '').substring(0, 8)}`;
  }

  /**
   * 映射微信性别值
   * @param {number} gender 微信性别值
   * @returns {string} 标准性别值
   * @private
   */
  _mapGender(gender) {
    switch (gender) {
      case 1:
        return 'male';
      case 2:
        return 'female';
      default:
        return 'unknown';
    }
  }

  /**
   * 清理过期的黑名单令牌（定时任务）
   */
  async cleanupExpiredTokens() {
    try {
      const redisClient = getRedisClient();
      // Redis的TTL会自动清理过期的键，这里主要是记录日志
      logger.info('清理过期令牌任务执行');
    } catch (error) {
      logger.error('清理过期令牌失败:', error);
    }
  }
}

module.exports = new AuthService();
