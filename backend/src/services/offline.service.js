const Redis = require('ioredis');
const { connectRedis } = require('../config/redis');
const logger = require('../utils/logger');
const Friendship = require('../models/Friendship');
const Message = require('../models/Message');

/**
 * 离线消息队列服务
 * 实现消息的缓存、推送和72小时过期机制
 */
class OfflineService {
  constructor() {
    this.redis = null;
    this.isRedisAvailable = false;
    this.OFFLINE_MESSAGE_TTL = 72 * 60 * 60; // 72小时，单位：秒
    this.OFFLINE_QUEUE_PREFIX = 'offline_queue:';
    this.PUSH_NOTIFICATION_PREFIX = 'push_notification:';
    this.init();
  }

  async init() {
    try {
      if (process.env.REDIS_URL) {
        this.redis = await connectRedis();
        this.isRedisAvailable = true;
        logger.info('离线消息服务初始化成功 - 使用Redis');
      } else {
        logger.warn('离线消息服务初始化 - Redis未配置，使用内存模式');
        this.memoryQueue = new Map(); // 内存模式
      }
    } catch (error) {
      logger.error('离线消息服务初始化失败:', error);
      this.memoryQueue = new Map(); // 降级到内存模式
    }
  }

  /**
   * 添加消息到离线队列
   * @param {string} userId - 接收者用户ID
   * @param {Object} message - 消息对象
   * @param {Object} senderInfo - 发送者信息
   */
  async addOfflineMessage(userId, message, senderInfo) {
    try {
      const offlineMessage = {
        messageId: message._id.toString(),
        conversationId: message.conversationId.toString(),
        senderId: message.senderId.toString(),
        senderInfo: {
          id: senderInfo._id.toString(),
          nickname: senderInfo.profile.nickname,
          avatar: senderInfo.profile.avatar
        },
        content: message.content,
        status: message.status,
        sentAt: message.sentAt,
        queuedAt: new Date()
      };

      if (this.isRedisAvailable && this.redis) {
        // 使用Redis存储
        const queueKey = `${this.OFFLINE_QUEUE_PREFIX}${userId}`;
        
        // 添加到队列
        await this.redis.lpush(queueKey, JSON.stringify(offlineMessage));
        
        // 设置TTL
        await this.redis.expire(queueKey, this.OFFLINE_MESSAGE_TTL);
        
        // 限制队列长度（最多1000条消息）
        await this.redis.ltrim(queueKey, 0, 999);
        
        logger.info('消息添加到Redis离线队列:', { 
          userId, 
          messageId: message._id,
          queueLength: await this.redis.llen(queueKey)
        });
      } else {
        // 使用内存存储
        if (!this.memoryQueue.has(userId)) {
          this.memoryQueue.set(userId, []);
        }
        
        const userQueue = this.memoryQueue.get(userId);
        userQueue.unshift(offlineMessage);
        
        // 限制队列长度
        if (userQueue.length > 1000) {
          userQueue.splice(1000);
        }
        
        logger.info('消息添加到内存离线队列:', { 
          userId, 
          messageId: message._id,
          queueLength: userQueue.length
        });
      }

      // 尝试发送推送通知
      await this.schedulePushNotification(userId, offlineMessage);

    } catch (error) {
      logger.error('添加离线消息失败:', error);
    }
  }

  /**
   * 获取用户的离线消息
   * @param {string} userId - 用户ID
   * @param {number} limit - 获取数量限制
   * @returns {Array} 离线消息列表
   */
  async getOfflineMessages(userId, limit = 50) {
    try {
      let messages = [];

      if (this.isRedisAvailable && this.redis) {
        // 从Redis获取
        const queueKey = `${this.OFFLINE_QUEUE_PREFIX}${userId}`;
        const rawMessages = await this.redis.lrange(queueKey, 0, limit - 1);
        
        messages = rawMessages.map(raw => {
          try {
            return JSON.parse(raw);
          } catch (error) {
            logger.error('解析离线消息失败:', error);
            return null;
          }
        }).filter(Boolean);
        
      } else {
        // 从内存获取
        const userQueue = this.memoryQueue.get(userId);
        if (userQueue) {
          messages = userQueue.slice(0, limit);
        }
      }

      logger.info('获取离线消息:', { 
        userId, 
        count: messages.length,
        limit 
      });

      return messages;
    } catch (error) {
      logger.error('获取离线消息失败:', error);
      return [];
    }
  }

  /**
   * 清空用户的离线消息队列
   * @param {string} userId - 用户ID
   */
  async clearOfflineMessages(userId) {
    try {
      if (this.isRedisAvailable && this.redis) {
        const queueKey = `${this.OFFLINE_QUEUE_PREFIX}${userId}`;
        await this.redis.del(queueKey);
      } else {
        this.memoryQueue.delete(userId);
      }

      logger.info('清空离线消息队列:', { userId });
    } catch (error) {
      logger.error('清空离线消息队列失败:', error);
    }
  }

  /**
   * 删除特定的离线消息
   * @param {string} userId - 用户ID
   * @param {string} messageId - 消息ID
   */
  async removeOfflineMessage(userId, messageId) {
    try {
      if (this.isRedisAvailable && this.redis) {
        const queueKey = `${this.OFFLINE_QUEUE_PREFIX}${userId}`;
        const messages = await this.redis.lrange(queueKey, 0, -1);
        
        // 找到并删除指定消息
        for (let i = 0; i < messages.length; i++) {
          try {
            const message = JSON.parse(messages[i]);
            if (message.messageId === messageId) {
              await this.redis.lrem(queueKey, 1, messages[i]);
              break;
            }
          } catch (error) {
            logger.error('解析消息失败:', error);
          }
        }
      } else {
        const userQueue = this.memoryQueue.get(userId);
        if (userQueue) {
          const index = userQueue.findIndex(msg => msg.messageId === messageId);
          if (index !== -1) {
            userQueue.splice(index, 1);
          }
        }
      }

      logger.info('删除离线消息:', { userId, messageId });
    } catch (error) {
      logger.error('删除离线消息失败:', error);
    }
  }

  /**
   * 获取离线消息统计
   * @param {string} userId - 用户ID
   * @returns {Object} 统计信息
   */
  async getOfflineMessageStats(userId) {
    try {
      let totalCount = 0;
      let oldestMessageTime = null;

      if (this.isRedisAvailable && this.redis) {
        const queueKey = `${this.OFFLINE_QUEUE_PREFIX}${userId}`;
        totalCount = await this.redis.llen(queueKey);
        
        if (totalCount > 0) {
          const oldestRaw = await this.redis.lindex(queueKey, -1);
          if (oldestRaw) {
            try {
              const oldest = JSON.parse(oldestRaw);
              oldestMessageTime = oldest.queuedAt;
            } catch (error) {
              logger.error('解析最旧消息失败:', error);
            }
          }
        }
      } else {
        const userQueue = this.memoryQueue.get(userId);
        if (userQueue) {
          totalCount = userQueue.length;
          if (totalCount > 0) {
            oldestMessageTime = userQueue[userQueue.length - 1].queuedAt;
          }
        }
      }

      return {
        totalCount,
        oldestMessageTime,
        hasMessages: totalCount > 0
      };
    } catch (error) {
      logger.error('获取离线消息统计失败:', error);
      return {
        totalCount: 0,
        oldestMessageTime: null,
        hasMessages: false
      };
    }
  }

  /**
   * 调度推送通知
   * @param {string} userId - 接收者用户ID
   * @param {Object} message - 消息对象
   */
  async schedulePushNotification(userId, message) {
    try {
      // 检查用户的推送设置
      const pushSettings = await this.getUserPushSettings(userId);
      if (!pushSettings.enabled) {
        return;
      }

      const notificationData = {
        userId,
        title: `${message.senderInfo.nickname}发来新消息`,
        body: this.getMessageSummary(message),
        data: {
          type: 'new_message',
          conversationId: message.conversationId,
          messageId: message.messageId,
          senderId: message.senderId
        },
        scheduledAt: new Date(),
        attempts: 0,
        maxAttempts: 3
      };

      if (this.isRedisAvailable && this.redis) {
        const notificationKey = `${this.PUSH_NOTIFICATION_PREFIX}${userId}:${message.messageId}`;
        await this.redis.setex(
          notificationKey, 
          this.OFFLINE_MESSAGE_TTL, 
          JSON.stringify(notificationData)
        );
      }

      // 这里可以集成实际的推送服务
      // 比如: 苹果 APNs, 谷歌 FCM, 微信小程序模板消息等
      logger.info('推送通知已调度:', {
        userId,
        messageId: message.messageId,
        title: notificationData.title
      });

      // 模拟推送通知发送
      this.sendPushNotification(notificationData);

    } catch (error) {
      logger.error('调度推送通知失败:', error);
    }
  }

  /**
   * 发送推送通知（模拟实现）
   * @param {Object} notificationData - 通知数据
   */
  async sendPushNotification(notificationData) {
    // 这里应该集成实际的推送服务
    // 目前只是记录日志
    logger.info('模拟发送推送通知:', {
      userId: notificationData.userId,
      title: notificationData.title,
      body: notificationData.body
    });

    // 实际实现示例（需要根据使用的推送服务调整）:
    /*
    try {
      // 微信小程序模板消息
      await this.sendWechatTemplateMessage(notificationData);
      
      // 或者其他推送服务
      await this.sendFCMNotification(notificationData);
      
    } catch (error) {
      logger.error('推送通知发送失败:', error);
    }
    */
  }

  /**
   * 获取用户推送设置
   * @param {string} userId - 用户ID
   * @returns {Object} 推送设置
   */
  async getUserPushSettings(userId) {
    // 这里应该从数据库或缓存中获取用户的推送设置
    // 目前返回默认设置
    return {
      enabled: true,
      messageNotification: true,
      friendRequest: true,
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00'
      }
    };
  }

  /**
   * 获取消息摘要用于推送通知
   * @param {Object} message - 消息对象
   * @returns {string} 消息摘要
   */
  getMessageSummary(message) {
    switch (message.content.type) {
      case 'text':
        const text = message.content.text || '';
        return text.length > 50 ? text.substring(0, 50) + '...' : text;
      case 'image':
        return '[图片]';
      case 'business_card':
        return '[名片]';
      case 'system':
        return '[系统消息]';
      default:
        return '[消息]';
    }
  }

  /**
   * 清理过期的离线消息
   */
  async cleanupExpiredMessages() {
    try {
      if (this.isRedisAvailable && this.redis) {
        // Redis会自动处理TTL，不需要手动清理
        logger.info('Redis自动清理过期消息');
      } else {
        // 内存模式需要手动清理
        const now = new Date();
        const expireTime = this.OFFLINE_MESSAGE_TTL * 1000; // 转换为毫秒

        for (const [userId, messages] of this.memoryQueue.entries()) {
          const validMessages = messages.filter(msg => {
            const queuedTime = new Date(msg.queuedAt);
            return (now.getTime() - queuedTime.getTime()) < expireTime;
          });

          if (validMessages.length !== messages.length) {
            this.memoryQueue.set(userId, validMessages);
            logger.info('清理过期离线消息:', {
              userId,
              original: messages.length,
              remaining: validMessages.length
            });
          }
        }
      }
    } catch (error) {
      logger.error('清理过期消息失败:', error);
    }
  }

  /**
   * 获取系统统计信息
   * @returns {Object} 系统统计
   */
  async getSystemStats() {
    try {
      let totalQueues = 0;
      let totalMessages = 0;

      if (this.isRedisAvailable && this.redis) {
        const keys = await this.redis.keys(`${this.OFFLINE_QUEUE_PREFIX}*`);
        totalQueues = keys.length;

        for (const key of keys) {
          const count = await this.redis.llen(key);
          totalMessages += count;
        }
      } else {
        totalQueues = this.memoryQueue.size;
        for (const messages of this.memoryQueue.values()) {
          totalMessages += messages.length;
        }
      }

      return {
        totalQueues,
        totalMessages,
        storageType: this.isRedisAvailable ? 'redis' : 'memory',
        ttl: this.OFFLINE_MESSAGE_TTL
      };
    } catch (error) {
      logger.error('获取系统统计失败:', error);
      return {
        totalQueues: 0,
        totalMessages: 0,
        storageType: 'unknown',
        ttl: this.OFFLINE_MESSAGE_TTL
      };
    }
  }
}

// 创建单例实例
const offlineService = new OfflineService();

// 定期清理过期消息（每小时执行一次）
setInterval(() => {
  offlineService.cleanupExpiredMessages();
}, 60 * 60 * 1000);

module.exports = offlineService;
