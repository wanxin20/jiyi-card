const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const Friendship = require('../models/Friendship');
const logger = require('../utils/logger');
const offlineService = require('../services/offline.service');

/**
 * Socket.io聊天模块 - 优化版本
 */
module.exports = (io) => {
  // 在线用户映射
  const onlineUsers = new Map();

  // 用户房间映射
  const userRooms = new Map();

  // 消息发送限流器 (每用户每分钟最多60条消息)
  const rateLimiters = new Map();

  // 连接状态监控
  const connectionStats = {
    totalConnections: 0,
    activeConnections: 0,
    totalMessages: 0,
    errors: 0
  };

  // 清理函数 - 防止内存泄漏
  const cleanup = () => {
    const now = Date.now();
    const INACTIVE_THRESHOLD = 24 * 60 * 60 * 1000; // 24小时

    // 清理不活跃的限流器
    for (const [userId, limiter] of rateLimiters.entries()) {
      if (now - limiter.lastActivity > INACTIVE_THRESHOLD) {
        rateLimiters.delete(userId);
      }
    }

    logger.info('WebSocket资源清理完成', {
      onlineUsers: onlineUsers.size,
      rateLimiters: rateLimiters.size,
      stats: connectionStats
    });
  };

  // 每小时执行一次清理
  const cleanupInterval = setInterval(cleanup, 60 * 60 * 1000);

  // 限流检查函数
  const checkRateLimit = (userId) => {
    const now = Date.now();
    const windowMs = 60 * 1000; // 1分钟窗口
    const maxRequests = 60; // 每分钟最多60条消息

    if (!rateLimiters.has(userId)) {
      rateLimiters.set(userId, {
        requests: 1,
        windowStart: now,
        lastActivity: now
      });
      return true;
    }

    const limiter = rateLimiters.get(userId);
    limiter.lastActivity = now;

    // 重置窗口
    if (now - limiter.windowStart > windowMs) {
      limiter.requests = 1;
      limiter.windowStart = now;
      return true;
    }

    // 检查是否超过限制
    if (limiter.requests >= maxRequests) {
      return false;
    }

    limiter.requests++;
    return true;
  };

  // Socket认证中间件 - 增强版本
  io.use(async (socket, next) => {
    const startTime = Date.now();
    
    try {
      // 从多个地方尝试获取token
      const token = socket.handshake.auth.token || 
                   socket.handshake.query.token ||
                   socket.request.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        connectionStats.errors++;
        logger.warn('Socket认证失败 - 令牌缺失', {
          ip: socket.request.connection.remoteAddress,
          userAgent: socket.request.headers['user-agent']
        });
        return next(new Error('认证令牌缺失'));
      }

      // 验证JWT
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // 检查token是否即将过期 (30分钟内)
      const tokenExp = decoded.exp * 1000;
      const now = Date.now();
      if (tokenExp - now < 30 * 60 * 1000) {
        logger.warn('Socket认证 - Token即将过期', {
          userId: decoded.userId,
          expiresIn: Math.round((tokenExp - now) / 1000 / 60) + '分钟'
        });
      }
      
      // 查找用户并增加字段
      const user = await User.findById(decoded.userId)
        .select('_id profile.nickname profile.avatar status lastActive')
        .lean(); // 使用lean()提高性能

      if (!user || user.status !== 'active') {
        connectionStats.errors++;
        logger.warn('Socket认证失败 - 用户无效', {
          userId: decoded.userId,
          userExists: !!user,
          userStatus: user?.status
        });
        return next(new Error('用户不存在或已被禁用'));
      }

      // 检查用户是否已经连接 (防止多重连接)
      if (onlineUsers.has(user._id.toString())) {
        logger.info('用户重复连接 - 断开旧连接', {
          userId: user._id.toString(),
          nickname: user.profile.nickname
        });
        
        const existingUser = onlineUsers.get(user._id.toString());
        const existingSocket = io.sockets.sockets.get(existingUser.socketId);
        if (existingSocket) {
          existingSocket.disconnect(true);
        }
      }

      socket.userId = user._id.toString();
      socket.user = user;
      socket.authenticatedAt = new Date();
      
      connectionStats.totalConnections++;
      
      logger.info('Socket认证成功', {
        userId: user._id.toString(),
        nickname: user.profile.nickname,
        authTime: Date.now() - startTime + 'ms',
        ip: socket.request.connection.remoteAddress
      });
      
      next();
    } catch (error) {
      connectionStats.errors++;
      
      if (error.name === 'JsonWebTokenError') {
        logger.warn('Socket认证失败 - JWT无效', { 
          error: error.message,
          ip: socket.request.connection.remoteAddress 
        });
        return next(new Error('认证令牌无效'));
      } else if (error.name === 'TokenExpiredError') {
        logger.warn('Socket认证失败 - JWT过期', { 
          expiredAt: error.expiredAt,
          ip: socket.request.connection.remoteAddress 
        });
        return next(new Error('认证令牌已过期'));
      }
      
      logger.error('Socket认证失败 - 未知错误:', {
        error: error.message,
        stack: error.stack,
        ip: socket.request.connection.remoteAddress
      });
      next(new Error('认证失败'));
    }
  });

  // 连接处理 - 增强版本
  io.on('connection', (socket) => {
    const userId = socket.userId;
    connectionStats.activeConnections++;
    
    logger.info('用户连接Socket:', { 
      userId, 
      socketId: socket.id,
      nickname: socket.user.profile.nickname,
      ip: socket.request.connection.remoteAddress,
      userAgent: socket.request.headers['user-agent']
    });

    // 记录在线用户
    onlineUsers.set(userId, {
      socketId: socket.id,
      user: socket.user,
      connectedAt: new Date(),
      lastActivity: new Date(),
      messageCount: 0
    });

    // 异步操作，避免阻塞连接
    setImmediate(async () => {
      try {
        // 通知好友用户上线
        await notifyFriendsOnlineStatus(userId, true);

        // 加入用户个人房间（用于接收个人通知）
        socket.join(`user:${userId}`);

        // 用户上线时发送离线消息
        await deliverOfflineMessages(socket, userId);

        // 发送连接成功确认
        socket.emit('connection_established', {
          userId,
          connectedAt: new Date(),
          serverTime: new Date().toISOString()
        });

      } catch (error) {
        logger.error('连接后处理失败:', { userId, error: error.message });
        socket.emit('error', { message: '连接初始化失败，请重新连接' });
      }
    });

    // 处理加入会话房间
    socket.on('join_conversation', async (data) => {
      try {
        const { conversationId } = data;
        
        // 验证用户是否有权限访问此会话
        const conversation = await Conversation.findById(conversationId);
        
        if (!conversation) {
          socket.emit('error', { message: '会话不存在' });
          return;
        }

        const hasAccess = conversation.participants.some(
          p => p.userId.toString() === userId
        );

        if (!hasAccess) {
          socket.emit('error', { message: '无权限访问此会话' });
          return;
        }

        // 离开之前的会话房间
        const currentRooms = userRooms.get(userId) || [];
        currentRooms.forEach(room => {
          if (room.startsWith('conversation:')) {
            socket.leave(room);
          }
        });

        // 加入新会话房间
        const roomName = `conversation:${conversationId}`;
        socket.join(roomName);
        
        // 更新用户房间映射
        const userRoomSet = new Set(currentRooms);
        userRoomSet.add(roomName);
        userRooms.set(userId, Array.from(userRoomSet));

        logger.info('用户加入会话房间:', { userId, conversationId, roomName });

        socket.emit('joined_conversation', { conversationId });

      } catch (error) {
        logger.error('加入会话房间失败:', error);
        socket.emit('error', { message: '加入会话失败' });
      }
    });

    // 处理发送消息 - 增强版本
    socket.on('send_message', async (data) => {
      const startTime = Date.now();
      
      try {
        // 限流检查
        if (!checkRateLimit(userId)) {
          socket.emit('message_failed', {
            tempId: data.tempId,
            error: '发送消息过于频繁，请稍后再试',
            code: 'RATE_LIMIT_EXCEEDED'
          });
          logger.warn('消息发送被限流:', { userId, ip: socket.request.connection.remoteAddress });
          return;
        }

        const { conversationId, type, content, replyTo } = data;

        // 输入验证
        if (!conversationId || !type || !content) {
          socket.emit('message_failed', {
            tempId: data.tempId,
            error: '消息参数不完整',
            code: 'INVALID_PARAMS'
          });
          return;
        }

        // 内容长度验证
        const maxContentLength = type === 'text' ? 5000 : 10000;
        const contentStr = JSON.stringify(content);
        if (contentStr.length > maxContentLength) {
          socket.emit('message_failed', {
            tempId: data.tempId,
            error: '消息内容过长',
            code: 'CONTENT_TOO_LONG'
          });
          return;
        }

        // 验证会话权限
        const conversation = await Conversation.findById(conversationId)
          .select('participants')
          .lean();
          
        if (!conversation) {
          socket.emit('message_failed', {
            tempId: data.tempId,
            error: '会话不存在',
            code: 'CONVERSATION_NOT_FOUND'
          });
          return;
        }

        const hasAccess = conversation.participants.some(
          p => p.userId.toString() === userId
        );

        if (!hasAccess) {
          socket.emit('message_failed', {
            tempId: data.tempId,
            error: '无权限发送消息',
            code: 'ACCESS_DENIED'
          });
          return;
        }

        // 更新用户活动状态
        const userInfo = onlineUsers.get(userId);
        if (userInfo) {
          userInfo.lastActivity = new Date();
          userInfo.messageCount++;
          onlineUsers.set(userId, userInfo);
        }

        // 创建消息
        let message;
        
        switch (type) {
          case 'text':
            // 文本内容安全验证
            if (!content.text || typeof content.text !== 'string') {
              socket.emit('message_failed', {
                tempId: data.tempId,
                error: '文本消息内容无效',
                code: 'INVALID_TEXT_CONTENT'
              });
              return;
            }
            
            message = await Message.createTextMessage(
              conversationId, 
              userId, 
              content.text.trim(), // 去除首尾空格
              replyTo
            );
            break;
            
          case 'image':
            // 图片内容验证
            if (!content.image || !content.image.url) {
              socket.emit('message_failed', {
                tempId: data.tempId,
                error: '图片消息内容无效',
                code: 'INVALID_IMAGE_CONTENT'
              });
              return;
            }
            
            message = await Message.createImageMessage(
              conversationId, 
              userId, 
              content.image
            );
            break;
            
          case 'business_card':
            // 名片内容验证
            if (!content.businessCard || !content.businessCard.userId) {
              socket.emit('message_failed', {
                tempId: data.tempId,
                error: '名片消息内容无效',
                code: 'INVALID_BUSINESS_CARD_CONTENT'
              });
              return;
            }
            
            message = await Message.createBusinessCardMessage(
              conversationId, 
              userId, 
              content.businessCard.userId
            );
            break;
            
          default:
            socket.emit('message_failed', {
              tempId: data.tempId,
              error: '不支持的消息类型: ' + type,
              code: 'UNSUPPORTED_MESSAGE_TYPE'
            });
            return;
        }

        // 异步更新会话最后一条消息，避免阻塞
        setImmediate(async () => {
          try {
            await Conversation.updateLastMessage(conversationId, message);
          } catch (error) {
            logger.error('更新会话最后消息失败:', { conversationId, messageId: message._id, error: error.message });
          }
        });

        // 广播消息到会话房间
        const roomName = `conversation:${conversationId}`;
        const messagePayload = {
          message: {
            id: message._id,
            conversationId: message.conversationId,
            senderId: message.senderId,
            senderInfo: {
              id: socket.user._id,
              nickname: socket.user.profile.nickname,
              avatar: socket.user.profile.avatar
            },
            content: message.content,
            status: message.status,
            sentAt: message.sentAt,
            replyTo: message.replyTo
          },
          serverTime: new Date().toISOString()
        };

        io.to(roomName).emit('new_message', messagePayload);
        connectionStats.totalMessages++;

        // 更新好友关系中的未读计数
        const participants = conversation.participants.filter(
          p => p.userId.toString() !== userId
        );

        for (const participant of participants) {
          await Friendship.updateUnreadCount(userId, participant.userId, 1);
          
          // 如果用户离线，添加到离线消息队列
          if (!onlineUsers.has(participant.userId.toString())) {
            offlineService.addOfflineMessage(participant.userId.toString(), message, socket.user);
            logger.info('用户离线，消息添加到离线队列:', { 
              to: participant.userId, 
              from: userId,
              messageType: type 
            });
          }
        }

        // 确认消息发送成功
        socket.emit('message_sent', {
          tempId: data.tempId, // 客户端临时ID
          messageId: message._id,
          sentAt: message.sentAt,
          serverTime: new Date().toISOString()
        });

        const processingTime = Date.now() - startTime;
        logger.info('消息发送成功:', { 
          userId, 
          conversationId, 
          messageId: message._id,
          type,
          processingTime: processingTime + 'ms',
          participantCount: participants.length
        });

      } catch (error) {
        connectionStats.errors++;
        logger.error('发送消息失败:', {
          userId,
          conversationId: data.conversationId,
          type: data.type,
          error: error.message,
          stack: error.stack,
          processingTime: Date.now() - startTime + 'ms'
        });
        
        socket.emit('message_failed', {
          tempId: data.tempId,
          error: error.message || '消息发送失败',
          code: 'SEND_MESSAGE_ERROR',
          timestamp: new Date().toISOString()
        });
      }
    });

    // 处理消息已读
    socket.on('mark_messages_read', async (data) => {
      try {
        const { conversationId, messageIds } = data;

        // 标记消息为已读
        await Message.markAsRead(messageIds, userId);

        // 清零未读计数
        if (messageIds.length > 0) {
          const lastMessageId = messageIds[messageIds.length - 1];
          
          // 找到对话的另一方
          const conversation = await Conversation.findById(conversationId);
          const otherParticipant = conversation.participants.find(
            p => p.userId.toString() !== userId
          );

          if (otherParticipant) {
            await Friendship.markAsRead(userId, otherParticipant.userId, lastMessageId);
          }
        }

        // 通知发送者消息已被读取
        const roomName = `conversation:${conversationId}`;
        socket.to(roomName).emit('messages_read', {
          conversationId,
          messageIds,
          readBy: userId,
          readAt: new Date()
        });

        logger.info('消息标记已读:', { userId, conversationId, count: messageIds.length });

      } catch (error) {
        logger.error('标记消息已读失败:', error);
      }
    });

    // 处理正在输入状态
    socket.on('typing_start', (data) => {
      const { conversationId } = data;
      const roomName = `conversation:${conversationId}`;
      
      socket.to(roomName).emit('user_typing', {
        conversationId,
        userId,
        userInfo: {
          nickname: socket.user.profile.nickname,
          avatar: socket.user.profile.avatar
        },
        isTyping: true
      });
    });

    socket.on('typing_stop', (data) => {
      const { conversationId } = data;
      const roomName = `conversation:${conversationId}`;
      
      socket.to(roomName).emit('user_typing', {
        conversationId,
        userId,
        userInfo: {
          nickname: socket.user.profile.nickname,
          avatar: socket.user.profile.avatar
        },
        isTyping: false
      });
    });

    // 处理好友请求通知
    socket.on('friend_request_sent', (data) => {
      const { targetUserId } = data;
      
      // 发送通知给目标用户
      io.to(`user:${targetUserId}`).emit('friend_request_received', {
        fromUserId: userId,
        fromUser: {
          id: socket.user._id,
          nickname: socket.user.profile.nickname,
          avatar: socket.user.profile.avatar
        },
        timestamp: new Date()
      });
    });

    // 添加心跳检测
    socket.on('ping', () => {
      const userInfo = onlineUsers.get(userId);
      if (userInfo) {
        userInfo.lastActivity = new Date();
        onlineUsers.set(userId, userInfo);
      }
      socket.emit('pong', { timestamp: new Date().toISOString() });
    });

    // 添加获取在线状态功能
    socket.on('get_online_friends', async () => {
      try {
        const friendships = await Friendship.find({
          $or: [
            { userId, status: 'accepted' },
            { friendId: userId, status: 'accepted' }
          ]
        }).populate('userId friendId', '_id profile.nickname profile.avatar');

        const onlineFriends = friendships
          .map(friendship => {
            const friendId = friendship.userId.toString() === userId ? 
              friendship.friendId : friendship.userId;
            return {
              id: friendId._id.toString(),
              nickname: friendId.profile.nickname,
              avatar: friendId.profile.avatar,
              isOnline: onlineUsers.has(friendId._id.toString())
            };
          })
          .filter(friend => friend.isOnline);

        socket.emit('online_friends_list', onlineFriends);
      } catch (error) {
        logger.error('获取在线好友列表失败:', { userId, error: error.message });
        socket.emit('error', { message: '获取在线好友失败' });
      }
    });

    // 处理断开连接 - 增强版本
    socket.on('disconnect', async (reason) => {
      const disconnectTime = new Date();
      connectionStats.activeConnections = Math.max(0, connectionStats.activeConnections - 1);
      
      const userInfo = onlineUsers.get(userId);
      const sessionDuration = userInfo ? disconnectTime - userInfo.connectedAt : 0;
      
      logger.info('用户断开Socket连接:', { 
        userId, 
        socketId: socket.id,
        nickname: socket.user?.profile?.nickname,
        reason,
        sessionDuration: Math.round(sessionDuration / 1000) + '秒',
        messageCount: userInfo?.messageCount || 0
      });

      // 移除在线状态
      onlineUsers.delete(userId);
      userRooms.delete(userId);

      // 清理限流器
      rateLimiters.delete(userId);

      // 异步通知好友用户下线，避免阻塞断开过程
      setImmediate(async () => {
        try {
          await notifyFriendsOnlineStatus(userId, false);
        } catch (error) {
          logger.error('通知好友下线状态失败:', { userId, error: error.message });
        }
      });
    });

    // 错误处理
    socket.on('error', (error) => {
      logger.error('Socket错误:', { userId, socketId: socket.id, error });
    });
  });

  /**
   * 通知好友在线状态变化
   * @param {string} userId 用户ID
   * @param {boolean} isOnline 是否在线
   */
  async function notifyFriendsOnlineStatus(userId, isOnline) {
    try {
      // 获取用户的好友列表
      const friendships = await Friendship.find({
        $or: [
          { userId, status: 'accepted' },
          { friendId: userId, status: 'accepted' }
        ]
      }).populate('userId friendId', '_id');

      // 通知所有在线好友
      for (const friendship of friendships) {
        const friendId = friendship.userId.toString() === userId ? 
          friendship.friendId._id.toString() : 
          friendship.userId._id.toString();

        if (onlineUsers.has(friendId)) {
          io.to(`user:${friendId}`).emit('friend_online_status', {
            friendId: userId,
            isOnline,
            timestamp: new Date()
          });
        }
      }

    } catch (error) {
      logger.error('通知好友在线状态失败:', error);
    }
  }

  /**
   * 获取在线用户列表（管理用途）
   */
  function getOnlineUsers() {
    return Array.from(onlineUsers.entries()).map(([userId, info]) => ({
      userId,
      nickname: info.user.profile.nickname,
      connectedAt: info.connectedAt
    }));
  }

  /**
   * 向特定用户发送系统通知
   * @param {string} userId 用户ID
   * @param {Object} notification 通知内容
   */
  function sendNotificationToUser(userId, notification) {
    io.to(`user:${userId}`).emit('system_notification', notification);
  }

  /**
   * 向会话发送系统消息
   * @param {string} conversationId 会话ID
   * @param {Object} message 消息内容
   */
  function sendSystemMessageToConversation(conversationId, message) {
    io.to(`conversation:${conversationId}`).emit('system_message', message);
  }

  /**
   * 发送离线消息给上线用户
   * @param {Object} socket - Socket实例
   * @param {string} userId - 用户ID
   */
  async function deliverOfflineMessages(socket, userId) {
    try {
      const offlineMessages = await offlineService.getOfflineMessages(userId, 50);
      
      if (offlineMessages.length > 0) {
        logger.info('发送离线消息给上线用户:', { 
          userId, 
          messageCount: offlineMessages.length 
        });

        // 按时间顺序发送离线消息
        for (const offlineMessage of offlineMessages) {
          socket.emit('new_message', {
            message: offlineMessage,
            isOffline: true
          });

          // 短暂延迟，避免消息过于密集
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // 发送离线消息摘要
        socket.emit('offline_messages_delivered', {
          count: offlineMessages.length,
          deliveredAt: new Date()
        });

        // 清空已发送的离线消息
        await offlineService.clearOfflineMessages(userId);
      }
    } catch (error) {
      logger.error('发送离线消息失败:', error);
    }
  }

  // 服务器关闭时的清理
  process.on('SIGTERM', () => {
    logger.info('WebSocket服务器正在关闭...');
    clearInterval(cleanupInterval);
    
    // 通知所有在线用户服务器即将关闭
    io.emit('server_shutdown', {
      message: '服务器正在维护，请稍后重连',
      timestamp: new Date().toISOString()
    });
    
    // 给客户端时间处理关闭通知
    setTimeout(() => {
      io.close();
    }, 1000);
  });

  process.on('SIGINT', () => {
    logger.info('WebSocket服务器收到中断信号');
    clearInterval(cleanupInterval);
    io.close();
  });

  // 暴露工具函数和统计信息
  io.chatUtils = {
    getOnlineUsers,
    sendNotificationToUser,
    sendSystemMessageToConversation,
    deliverOfflineMessages: (userId) => {
      const userSocket = Array.from(io.sockets.sockets.values())
        .find(s => s.userId === userId);
      if (userSocket) {
        return deliverOfflineMessages(userSocket, userId);
      }
    },
    getConnectionStats: () => ({ ...connectionStats }),
    getRateLimitStats: () => ({
      activeLimiters: rateLimiters.size,
      totalUsers: onlineUsers.size
    }),
    cleanup: () => cleanup(),
    // 强制断开指定用户连接
    disconnectUser: (userId, reason = 'Admin disconnect') => {
      const userInfo = onlineUsers.get(userId);
      if (userInfo) {
        const socket = io.sockets.sockets.get(userInfo.socketId);
        if (socket) {
          socket.disconnect(true);
          logger.info('管理员断开用户连接:', { userId, reason });
          return true;
        }
      }
      return false;
    },
    // 广播系统公告
    broadcastAnnouncement: (announcement) => {
      io.emit('system_announcement', {
        ...announcement,
        timestamp: new Date().toISOString()
      });
      logger.info('广播系统公告:', announcement);
    }
  };

  // 定期报告连接统计
  setInterval(() => {
    if (connectionStats.activeConnections > 0) {
      logger.info('WebSocket连接统计:', {
        ...connectionStats,
        onlineUsers: onlineUsers.size,
        rateLimiters: rateLimiters.size
      });
    }
  }, 5 * 60 * 1000); // 每5分钟报告一次

  logger.info('WebSocket聊天模块初始化完成');
};
