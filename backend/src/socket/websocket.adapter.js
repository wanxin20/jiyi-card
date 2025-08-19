const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const url = require('url');
const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const Friendship = require('../models/Friendship');
const logger = require('../utils/logger');
const offlineService = require('../services/offline.service');

/**
 * WebSocket适配器 - 为微信小程序提供原生WebSocket支持
 */
class WebSocketAdapter {
  constructor(server) {
    this.server = server;
    this.wss = null;
    this.clients = new Map(); // 存储已认证的客户端
    this.onlineUsers = new Map(); // 在线用户映射
    this.userRooms = new Map(); // 用户房间映射
    
    this.init();
  }

  init() {
    // 创建WebSocket服务器
    this.wss = new WebSocket.Server({
      server: this.server,
      path: '/websocket',
      verifyClient: (info, callback) => {
        this.verifyClient(info)
          .then(result => {
            callback(result);
          })
          .catch(error => {
            logger.error('WebSocket验证客户端失败:', error);
            callback(false);
          });
      }
    });

    this.wss.on('connection', this.handleConnection.bind(this));
    
    logger.info('🚀 WebSocket服务器启动完成，监听路径: /websocket');
  }

  // 验证客户端连接
  async verifyClient(info) {
    try {
      const query = url.parse(info.req.url, true).query;
      const token = query.token;

      // 详细的握手协议日志
      logger.info('🔐 WebSocket客户端验证中...', { 
        hasToken: !!token, 
        tokenLength: token ? token.length : 0,
        handshakeHeaders: {
          host: info.req.headers.host,
          upgrade: info.req.headers.upgrade,
          connection: info.req.headers.connection,
          'sec-websocket-version': info.req.headers['sec-websocket-version'],
          'sec-websocket-key': info.req.headers['sec-websocket-key'] ? 'present' : 'missing',
          origin: info.req.headers.origin || 'none',
          userAgent: info.req.headers['user-agent']
        },
        clientIP: info.req.connection.remoteAddress
      });

      if (!token) {
        logger.warn('WebSocket连接缺少token');
        return false;
      }

      // 验证JWT
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // 查找用户
      const user = await User.findById(decoded.userId)
        .select('_id profile.nickname profile.avatar status');

      if (!user || user.status !== 'active') {
        logger.warn('❌ WebSocket用户验证失败');
        return false;
      }

      // 将用户信息附加到请求对象
      info.req.user = user;
      info.req.userId = user._id.toString();
      
      logger.info('✅ WebSocket验证成功 - 握手协议完成:', { 
        userId: user._id.toString(),
        nickname: user.profile?.nickname,
        handshakeComplete: true,
        expectedResponse: {
          statusCode: 101,
          statusText: 'Switching Protocols',
          upgradeHeader: 'websocket',
          connectionHeader: 'Upgrade',
          secWebSocketAccept: 'will_be_generated'
        }
      });
      
      return true;
    } catch (error) {
      logger.error('WebSocket客户端验证失败:', error);
      return false;
    }
  }

  // 处理新连接
  handleConnection(ws, req) {
    const userId = req.userId;
    const user = req.user;

    // 添加安全检查
    if (!user || !userId) {
      logger.error('❌ WebSocket连接缺少用户信息');
      ws.close(1008, '用户信息缺失');
      return;
    }

    if (!user.profile) {
      logger.error('❌ WebSocket用户profile缺失');
      ws.close(1008, '用户profile缺失');
      return;
    }

    logger.info('🔗 WebSocket用户已连接 - 连接建立成功:', { 
      userId, 
      nickname: user.profile.nickname,
      connectionEstablished: true,
      protocolUpgrade: 'HTTP -> WebSocket',
      readyState: ws.readyState, // 1 = OPEN
      wsProtocol: ws.protocol || 'none'
    });

    // 存储客户端连接
    this.clients.set(userId, {
      ws,
      user,
      connectedAt: new Date(),
      currentRoom: null
    });

    // 记录在线用户
    this.onlineUsers.set(userId, {
      user,
      connectedAt: new Date()
    });

    // 通知好友用户上线
    this.notifyFriendsOnlineStatus(userId, true);

    // 设置消息处理器
    ws.on('message', (data) => {
      this.handleMessage(userId, data);
    });

    // 设置断开连接处理器
    ws.on('close', (code, reason) => {
      logger.info('🔌 WebSocket连接关闭:', { 
        userId, 
        nickname: user.profile.nickname,
        code
      });
      this.handleDisconnect(userId);
    });

    // 设置错误处理器
    ws.on('error', (error) => {
      logger.error('❌ WebSocket连接错误:', { userId, error: error.message });
    });

    // 发送连接成功消息
    this.sendToClient(userId, {
      type: 'connected',
      data: { userId, message: '连接成功' }
    });

    // 用户上线时发送离线消息
    this.deliverOfflineMessages(userId);
  }

  // 处理客户端消息
  handleMessage(userId, rawData) {
    try {
      const message = JSON.parse(rawData.toString());
      const { type, data } = message;

      logger.info('📨 收到客户端消息:', { userId, type });

      switch (type) {
        case 'ping':
          // 处理心跳消息（静默处理，不记录日志）
          this.sendToClient(userId, {
            type: 'pong',
            data: { timestamp: Date.now() }
          });
          break;
        case 'join_conversation':
          this.handleJoinConversation(userId, data);
          break;
        case 'leave_conversation':
          this.handleLeaveConversation(userId, data);
          break;
        case 'send_message':
          this.handleSendMessage(userId, data);
          break;
        case 'typing_start':
          this.handleTypingStart(userId, data);
          break;
        case 'typing_stop':
          this.handleTypingStop(userId, data);
          break;
        case 'mark_messages_read':
          this.handleMarkMessagesRead(userId, data);
          break;
        default:
          logger.warn('未知的WebSocket消息类型:', { userId, type });
      }
    } catch (error) {
      logger.error('处理WebSocket消息失败:', { userId, error });
      this.sendToClient(userId, {
        type: 'error',
        data: { message: '消息格式错误' }
      });
    }
  }

  // 处理加入会话
  async handleJoinConversation(userId, data) {
    try {
      const { conversationId } = data;
      
      // 验证用户是否有权限访问此会话
      const conversation = await Conversation.findById(conversationId);
      
      if (!conversation) {
        this.sendToClient(userId, {
          type: 'error',
          data: { message: '会话不存在' }
        });
        return;
      }

      const hasAccess = conversation.participants.some(
        p => p.userId.toString() === userId
      );

      if (!hasAccess) {
        this.sendToClient(userId, {
          type: 'error',
          data: { message: '无权限访问此会话' }
        });
        return;
      }

      // 更新用户当前房间
      const client = this.clients.get(userId);
      if (client) {
        client.currentRoom = conversationId;
      }

      // 更新用户房间映射
      this.userRooms.set(userId, conversationId);

      logger.info('🏠 用户加入会话:', { userId, conversationId });

      this.sendToClient(userId, {
        type: 'joined_conversation',
        data: { conversationId }
      });

    } catch (error) {
      logger.error('处理加入会话失败:', error);
      this.sendToClient(userId, {
        type: 'error',
        data: { message: '加入会话失败' }
      });
    }
  }

  // 处理离开会话
  handleLeaveConversation(userId, data) {
    const { conversationId } = data;
    
    const client = this.clients.get(userId);
    if (client && client.currentRoom === conversationId) {
      client.currentRoom = null;
    }

    this.userRooms.delete(userId);
    
    logger.info('🚪 用户离开会话:', { userId, conversationId });
  }

  // 处理发送消息
  async handleSendMessage(userId, data) {
    try {
      const { conversationId, type, content, tempId } = data;

      // 验证会话权限
      const conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        this.sendToClient(userId, {
          type: 'message_failed',
          data: { tempId, error: '会话不存在' }
        });
        return;
      }

      const hasAccess = conversation.participants.some(
        p => p.userId.toString() === userId
      );

      if (!hasAccess) {
        this.sendToClient(userId, {
          type: 'message_failed',
          data: { tempId, error: '无权限发送消息' }
        });
        return;
      }

      // 创建消息
      let message;
      
      switch (type) {
        case 'text':
          message = await Message.createTextMessage(
            conversationId, 
            userId, 
            content.text
          );
          break;
          
        case 'image':
          message = await Message.createImageMessage(
            conversationId, 
            userId, 
            content.image
          );
          break;
          
        case 'business_card':
          message = await Message.createBusinessCardMessage(
            conversationId, 
            userId, 
            content.businessCard.userId
          );
          break;
          
        default:
          this.sendToClient(userId, {
            type: 'message_failed',
            data: { tempId, error: '不支持的消息类型' }
          });
          return;
      }

      // 更新会话最后一条消息
      await Conversation.updateLastMessage(conversationId, message);

      // 获取发送者信息
      const sender = this.clients.get(userId)?.user;

      // 广播消息到会话中的所有用户
      const participants = conversation.participants.map(p => p.userId.toString());
      
      for (const participantId of participants) {
        if (this.clients.has(participantId)) {
          this.sendToClient(participantId, {
            type: 'new_message',
            data: {
              message: {
                id: message._id.toString(),
                _id: message._id.toString(),
                conversationId: message.conversationId.toString(),
                senderId: message.senderId.toString(),
                senderInfo: {
                  id: sender._id.toString(),
                  nickname: sender.profile.nickname,
                  avatar: sender.profile.avatar
                },
                content: message.content,
                status: message.status,
                sentAt: message.sentAt
              }
            }
          });
        }
      }

      // 确认消息发送成功
      this.sendToClient(userId, {
        type: 'message_sent',
        data: {
          tempId,
          messageId: message._id,
          sentAt: message.sentAt
        }
      });

      // 更新好友关系中的未读计数
      const otherParticipants = participants.filter(id => id !== userId);
      for (const participantId of otherParticipants) {
        await Friendship.updateUnreadCount(userId, participantId, 1);
        
        // 如果用户离线，添加到离线消息队列
        if (!this.onlineUsers.has(participantId)) {
          offlineService.addOfflineMessage(participantId, message, sender);
          logger.info('用户离线，消息添加到离线队列:', { 
            to: participantId, 
            from: userId,
            messageType: type 
          });
        }
      }

      logger.info('📤 消息发送成功:', { 
        from: userId, 
        to: conversationId, 
        messageId: message._id,
        type 
      });

    } catch (error) {
      logger.error('发送消息失败:', error);
      this.sendToClient(userId, {
        type: 'message_failed',
        data: {
          tempId: data.tempId,
          error: error.message
        }
      });
    }
  }

  // 处理输入状态开始
  handleTypingStart(userId, data) {
    const { conversationId } = data;
    const sender = this.clients.get(userId)?.user;
    
    if (!sender) return;

    // 通知会话中的其他用户
    this.broadcastToConversation(conversationId, userId, {
      type: 'user_typing',
      data: {
        conversationId,
        userId,
        userInfo: {
          nickname: sender.profile.nickname,
          avatar: sender.profile.avatar
        },
        isTyping: true
      }
    });
  }

  // 处理输入状态停止
  handleTypingStop(userId, data) {
    const { conversationId } = data;
    const sender = this.clients.get(userId)?.user;
    
    if (!sender) return;

    // 通知会话中的其他用户
    this.broadcastToConversation(conversationId, userId, {
      type: 'user_typing',
      data: {
        conversationId,
        userId,
        userInfo: {
          nickname: sender.profile.nickname,
          avatar: sender.profile.avatar
        },
        isTyping: false
      }
    });
  }

  // 处理标记消息已读
  async handleMarkMessagesRead(userId, data) {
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
      this.broadcastToConversation(conversationId, userId, {
        type: 'messages_read',
        data: {
          conversationId,
          messageIds,
          readBy: userId,
          readAt: new Date()
        }
      });

      logger.info('消息标记已读:', { userId, conversationId, count: messageIds.length });

    } catch (error) {
      logger.error('标记消息已读失败:', error);
    }
  }

  // 处理断开连接
  handleDisconnect(userId) {
    // 移除客户端连接
    this.clients.delete(userId);
    this.onlineUsers.delete(userId);
    this.userRooms.delete(userId);

    // 通知好友用户下线
    this.notifyFriendsOnlineStatus(userId, false);
  }

  // 发送消息给指定客户端
  sendToClient(userId, message) {
    const client = this.clients.get(userId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(JSON.stringify(message));
        return true;
      } catch (error) {
        logger.error('发送WebSocket消息失败:', { userId, error });
        return false;
      }
    }
    return false;
  }

  // 向会话中的其他用户广播消息
  async broadcastToConversation(conversationId, excludeUserId, message) {
    try {
      const conversation = await Conversation.findById(conversationId);
      if (!conversation) return;

      const participants = conversation.participants
        .map(p => p.userId.toString())
        .filter(id => id !== excludeUserId);

      for (const participantId of participants) {
        this.sendToClient(participantId, message);
      }
    } catch (error) {
      logger.error('广播消息到会话失败:', error);
    }
  }

  // 通知好友在线状态变化
  async notifyFriendsOnlineStatus(userId, isOnline) {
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

        if (this.clients.has(friendId)) {
          this.sendToClient(friendId, {
            type: 'friend_online_status',
            data: {
              friendId: userId,
              isOnline,
              timestamp: new Date()
            }
          });
        }
      }

    } catch (error) {
      logger.error('通知好友在线状态失败:', error);
    }
  }

  // 获取在线用户列表
  getOnlineUsers() {
    return Array.from(this.onlineUsers.entries()).map(([userId, info]) => ({
      userId,
      nickname: info.user.profile.nickname,
      connectedAt: info.connectedAt
    }));
  }

  // 向特定用户发送系统通知
  sendNotificationToUser(userId, notification) {
    this.sendToClient(userId, {
      type: 'system_notification',
      data: notification
    });
  }

  /**
   * 发送离线消息给上线用户
   * @param {string} userId - 用户ID
   */
  async deliverOfflineMessages(userId) {
    try {
      const offlineMessages = await offlineService.getOfflineMessages(userId, 50);
      
      if (offlineMessages.length > 0) {
        logger.info('发送离线消息给上线用户:', { 
          userId, 
          messageCount: offlineMessages.length 
        });

        // 按时间顺序发送离线消息
        for (const offlineMessage of offlineMessages) {
          this.sendToClient(userId, {
            type: 'new_message',
            data: {
              message: offlineMessage,
              isOffline: true
            }
          });

          // 短暂延迟，避免消息过于密集
          await new Promise(resolve => setTimeout(resolve, 50));
        }

        // 发送离线消息摘要
        this.sendToClient(userId, {
          type: 'offline_messages_delivered',
          data: {
            count: offlineMessages.length,
            deliveredAt: new Date()
          }
        });

        // 清空已发送的离线消息
        await offlineService.clearOfflineMessages(userId);
      }
    } catch (error) {
      logger.error('发送离线消息失败:', error);
    }
  }

  /**
   * 获取离线消息统计
   * @param {string} userId - 用户ID
   */
  async getOfflineMessageStats(userId) {
    try {
      return await offlineService.getOfflineMessageStats(userId);
    } catch (error) {
      logger.error('获取离线消息统计失败:', error);
      return {
        totalCount: 0,
        oldestMessageTime: null,
        hasMessages: false
      };
    }
  }

  // 关闭WebSocket服务器
  close() {
    if (this.wss) {
      this.wss.close();
      logger.info('WebSocket服务器已关闭');
    }
  }
}

module.exports = WebSocketAdapter;