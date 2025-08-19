/**
 * WebSocket 实时通信管理器
 * 基于后端 Socket.io 实现的简洁、高效的前端WebSocket通信
 */

// 获取token的辅助函数
const getToken = () => {
  return uni.getStorageSync('accessToken');
};

// 获取WebSocket服务器地址
const getWebSocketUrl = () => {
  const baseUrl = import.meta.env.VITE_BASE_URL || 'http://localhost:3000';
  const wsUrl = baseUrl.replace('http://', 'ws://').replace('https://', 'wss://');
  const fullUrl = `${wsUrl}/websocket`;
  
  console.log('🔗 WebSocket连接地址:', {
    baseUrl,
    wsUrl,
    fullUrl,
    env: import.meta.env.MODE
  });
  
  return fullUrl;
};

/**
 * WebSocket连接管理器 - 全局单例
 */
class WebSocketManager {
  constructor() {
    if (WebSocketManager.instance) {
      return WebSocketManager.instance;
    }

    // 连接状态
    this.socket = null;
    this.connected = false;
    this.connecting = false;
    
    // 重连机制
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectInterval = 3000;
    this.reconnectTimeoutId = null;
    
    // 心跳机制
    this.heartbeatInterval = null;
    this.heartbeatTimeout = 60000; // 60秒心跳间隔，避免过于频繁
    this.pongTimeout = 15000; // pong响应超时时间
    this.pongTimeoutId = null;
    this.lastPingTime = 0;
    
    // 状态管理
    this.currentConversationId = null;
    this.eventListeners = new Map();
    
    // 兼容性属性
    this.fallbackMode = false; // 是否启用降级模式
    
    // 实例信息
    this.instanceId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    
    WebSocketManager.instance = this;
    
    console.log('🎯 WebSocket管理器初始化:', this.instanceId);
  }

  static getInstance() {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  /**
   * 初始化并连接WebSocket
   */
  async init() {
    return this.connect();
  }

  /**
   * 连接WebSocket
   */
  async connect() {
    if (this.connecting) {
      console.log('⏳ WebSocket正在连接中，等待完成...');
      // 返回一个Promise，等待当前连接完成
      return new Promise((resolve, reject) => {
        const checkConnection = () => {
          if (this.connected) {
            resolve();
          } else if (!this.connecting) {
            reject(new Error('连接失败'));
          } else {
            setTimeout(checkConnection, 100);
          }
        };
        checkConnection();
      });
    }

    if (this.connected && this.socket) {
      console.log('✅ WebSocket已连接，无需重复连接');
      return Promise.resolve();
    }

    const token = getToken();
    if (!token) {
      console.warn('❌ 没有token，无法建立WebSocket连接');
      throw new Error('认证令牌缺失');
    }

    this.connecting = true;

    try {
      console.log('🔗 开始建立WebSocket连接...');
      
      const wsUrl = getWebSocketUrl();
      
      return new Promise((resolve, reject) => {
        // 创建WebSocket连接，token作为查询参数传递（匹配后端实现）
        const wsUrlWithToken = `${wsUrl}?token=${token}`;
        
        console.log('📡 发起WebSocket握手请求:', {
          url: wsUrl, // 不包含token的URL
          method: 'GET',
          expectedHeaders: {
            'Connection': 'Upgrade',
            'Upgrade': 'websocket',
            'Sec-WebSocket-Version': '13',
            'Sec-WebSocket-Key': '[generated]'
          },
          expectedResponse: {
            statusCode: 101,
            statusText: 'Switching Protocols',
            headers: {
              'Connection': 'Upgrade',
              'Upgrade': 'websocket',
              'Sec-WebSocket-Accept': '[server_generated]'
            }
          }
        });
        
        this.socket = uni.connectSocket({
          url: wsUrlWithToken,
          header: {
            'Content-Type': 'application/json'
          },
          success: () => {
            console.log('🚀 WebSocket连接请求发送成功 - 等待服务器101响应');
          },
          fail: (error) => {
            console.error('❌ WebSocket连接请求失败:', error);
            this.connecting = false;
            reject(error);
          }
        });

        // 确保socket对象存在
        if (!this.socket) {
          console.error('❌ WebSocket对象创建失败');
          this.connecting = false;
          reject(new Error('WebSocket对象创建失败'));
          return;
        }

        // 监听连接打开
        this.socket.onOpen = (event) => {
          console.log('✅ WebSocket连接已建立');
          console.log('🔍 握手协议信息:', {
            readyState: this.socket.readyState,
            protocol: this.socket.protocol || 'none',
            extensions: this.socket.extensions || 'none',
            url: wsUrlWithToken.split('?')[0], // 隐藏token
            hasToken: !!token
          });
          console.log('🔍 连接状态更新前:', { connected: this.connected, connecting: this.connecting });
          
          this.connected = true;
          this.connecting = false;
          this.reconnectAttempts = 0;
          
          console.log('🔍 连接状态更新后:', { connected: this.connected, connecting: this.connecting });
          console.log('📊 WebSocket握手成功 - 状态码应为101 (Switching Protocols)');
          
          // 延迟启动心跳，给连接稳定时间
          setTimeout(() => {
            if (this.connected) {
              this.startHeartbeat();
            }
          }, 5000);
          
          // 触发连接成功事件
          this.emit('connected');
          
          // 通过uni事件总线通知其他组件
          uni.$emit('socket_connected');
          
          resolve();
        };

        // 监听连接关闭
        this.socket.onClose = (event) => {
          console.log('❌ WebSocket连接已关闭:', {
            code: event.code,
            reason: event.reason,
            wasClean: event.wasClean,
            codeDescription: this.getCloseCodeDescription(event.code)
          });
          this.connected = false;
          this.connecting = false;
          
          // 停止心跳
          this.stopHeartbeat();
          
          // 触发断开连接事件
          this.emit('disconnected', event);
          
          // 通过uni事件总线通知其他组件
          uni.$emit('socket_disconnected', event);
          
          // 如果不是正常关闭(code 1000)，尝试重连
          if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
        };

        // 监听连接错误
        this.socket.onError = (error) => {
          console.error('❌ WebSocket连接错误:', error);
          this.connected = false;
          this.connecting = false;
          
          this.emit('error', error);
          
          if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
          
          reject(error);
        };

        // 监听消息
        this.socket.onMessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.handleMessage(data);
          } catch (error) {
            console.error('❌ 解析WebSocket消息失败:', error, event.data);
          }
        };
      });

    } catch (error) {
      this.connecting = false;
      console.error('❌ WebSocket连接失败:', error);
      throw error;
    }
  }

  /**
   * 处理接收到的消息
   */
  handleMessage(data) {
    const { type, payload } = data;
    
    switch (type) {
      case 'pong':
        this.handlePong(payload);
        break;
      case 'connection_established':
        console.log('🎉 WebSocket连接确认');
        this.emit('ready', payload);
        break;
      case 'new_message':
        console.log('📨 收到新消息', payload);
        this.emit('newMessage', payload);
        uni.$emit('new_message', payload);
        break;
      case 'message_sent':
        console.log('✅ 消息发送成功', payload);
        this.emit('messageSent', payload);
        uni.$emit('message_sent', payload);
        break;
      case 'message_failed':
        console.log('❌ 消息发送失败', payload);
        this.emit('messageFailed', payload);
        uni.$emit('message_failed', payload);
        break;
      case 'joined_conversation':
        console.log('🏠 加入会话成功');
        this.emit('joinedConversation', payload);
        break;
      case 'user_typing':
        this.emit('userTyping', payload);
        break;
      case 'messages_read':
        this.emit('messagesRead', payload);
        break;
      case 'friend_request_received':
        console.log('👥 收到好友请求');
        this.emit('friendRequest', payload);
        break;
      case 'friend_online_status':
        this.emit('friendOnlineStatus', payload);
        break;
      case 'system_notification':
        console.log('🔔 系统通知');
        this.emit('systemNotification', payload);
        break;
      case 'offline_messages_delivered':
        console.log('📦 离线消息送达:', payload.count);
        this.emit('offlineMessagesDelivered', payload);
        break;
      case 'error':
        console.error('❌ 服务器错误:', payload);
        this.emit('serverError', payload);
        break;
      default:
        console.log('❓ 未处理的消息类型:', type, payload);
    }
  }



  /**
   * 心跳机制
   */
  startHeartbeat() {
    this.stopHeartbeat();
    
    console.log('💓 启动心跳机制，间隔:', this.heartbeatTimeout / 1000, '秒');
    
    this.heartbeatInterval = setInterval(() => {
      if (this.connected && this.socket) {
        this.sendPing();
      } else {
        console.log('💓 心跳检查：连接已断开，停止心跳');
        this.stopHeartbeat();
      }
    }, this.heartbeatTimeout);
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    
    if (this.pongTimeoutId) {
      clearTimeout(this.pongTimeoutId);
      this.pongTimeoutId = null;
    }
  }

  sendPing() {
    this.lastPingTime = Date.now();
    console.log('💓 发送心跳ping');
    
    this.sendInternalMessage('ping', { timestamp: this.lastPingTime });
    
    // 设置pong超时检测
    this.pongTimeoutId = setTimeout(() => {
      console.warn('⚠️ 心跳超时，连接可能异常');
      this.handleHeartbeatTimeout();
    }, this.pongTimeout);
  }

  handlePong(payload) {
    if (this.pongTimeoutId) {
      clearTimeout(this.pongTimeoutId);
      this.pongTimeoutId = null;
    }

    const latency = Date.now() - (payload?.timestamp || this.lastPingTime);
    console.log(`💓 收到心跳pong，延迟: ${latency}ms`);
  }

  handleHeartbeatTimeout() {
    console.error('❌ 心跳超时，主动断开连接重连');
    this.disconnect();
    this.scheduleReconnect();
  }

  /**
   * 重连机制
   */
  scheduleReconnect() {
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
    }

    this.reconnectAttempts++;
    const delay = Math.min(this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1), 30000);
    
    console.log(`🔄 计划重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})，延迟: ${delay / 1000}秒`);
    
    this.reconnectTimeoutId = setTimeout(() => {
      console.log('🚀 开始重连...');
      this.connect().catch(error => {
        console.error('❌ 重连失败:', error);
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          this.scheduleReconnect();
        } else {
          console.error('❌ 达到最大重连次数，停止重连');
          this.emit('reconnectFailed');
        }
      });
    }, delay);
  }

  /**
   * 断开连接
   */
  disconnect() {
    console.log('🔌 断开WebSocket连接');
    
    this.stopHeartbeat();
    
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }

    if (this.socket) {
      try {
        this.socket.close({
          code: 1000,
          reason: '正常关闭'
        });
      } catch (error) {
        console.error('❌ 关闭WebSocket时出错:', error);
      }
      this.socket = null;
    }

    this.connected = false;
    this.connecting = false;
    this.currentConversationId = null;
  }

  /**
   * 强制重置初始化状态
   */
  forceResetInitialization() {
    console.log('🔄 强制重置WebSocket初始化状态');
    this.disconnect();
    this.connecting = false;
    this.connected = false;
    this.reconnectAttempts = 0;
    
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }
    
    this.stopHeartbeat();
  }

  /**
   * 销毁实例
   */
  destroy() {
    this.disconnect();
    this.eventListeners.clear();
    WebSocketManager.instance = null;
    console.log('🗑️ WebSocket管理器已销毁');
  }

  /* ==================== 聊天相关方法 ==================== */

  /**
   * 加入会话
   */
  joinConversation(conversationId) {
    if (!conversationId) {
      console.warn('❌ 会话ID不能为空');
      return false;
    }

    console.log('🏠 加入会话:', conversationId);
    this.currentConversationId = conversationId;
    
    return this.sendInternalMessage('join_conversation', { conversationId });
  }

  /**
   * 离开会话
   */
  leaveConversation() {
    if (this.currentConversationId) {
      console.log('🚪 离开会话:', this.currentConversationId);
      this.sendInternalMessage('leave_conversation', { 
        conversationId: this.currentConversationId 
      });
      this.currentConversationId = null;
    }
  }

  /**
   * 发送聊天消息
   */
  sendChatMessage(conversationId, messageData) {
    if (!conversationId || !messageData) {
      console.warn('❌ 发送消息参数不完整');
      return false;
    }

    console.log('📤 发送聊天消息:', {
      type: messageData.type,
      conversationId,
      connected: this.connected,
      socket: !!this.socket
    });
    
    return this.sendInternalMessage('send_message', {
      conversationId,
      ...messageData
    });
  }

  /**
   * 标记消息已读
   */
  markMessagesRead(conversationId, messageIds) {
    if (!conversationId || !messageIds || messageIds.length === 0) {
      return false;
    }

    return this.sendInternalMessage('mark_messages_read', {
      conversationId,
      messageIds
    });
  }

  /**
   * 发送输入状态
   */
  sendTypingStatus(conversationId, isTyping = true) {
    if (!conversationId) {
      return false;
    }

    const type = isTyping ? 'typing_start' : 'typing_stop';
    return this.sendInternalMessage(type, { conversationId });
  }

  /**
   * 发送好友请求通知
   */
  sendFriendRequest(targetUserId) {
    return this.sendInternalMessage('friend_request_sent', { targetUserId });
  }

  /**
   * 获取在线好友列表
   */
  getOnlineFriends() {
    return this.sendInternalMessage('get_online_friends');
  }

  /* ==================== 事件系统 ==================== */

  /**
   * 监听事件
   */
  on(event, callback) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(callback);
  }

  /**
   * 移除事件监听
   */
  off(event, callback) {
    if (!this.eventListeners.has(event)) {
      return;
    }
    
    const listeners = this.eventListeners.get(event);
    const index = listeners.indexOf(callback);
    if (index > -1) {
      listeners.splice(index, 1);
    }
  }

  /**
   * 触发事件
   */
  emit(event, data) {
    if (!this.eventListeners.has(event)) {
      return;
    }

    const listeners = this.eventListeners.get(event);
    listeners.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('❌ 事件回调执行失败:', event, error);
      }
    });
  }

  /* ==================== 状态查询 ==================== */

  /**
   * 获取连接状态
   */
  getStatus() {
    return {
      connected: this.connected,
      connecting: this.connecting,
      reconnectAttempts: this.reconnectAttempts,
      currentConversationId: this.currentConversationId,
      instanceId: this.instanceId
    };
  }

  /**
   * 获取连接状态（兼容旧版本）
   */
  getConnectionStatus() {
    return {
      connected: this.connected,
      connecting: this.connecting,
      reconnectAttempts: this.reconnectAttempts,
      fallbackMode: this.fallbackMode,
      initializationLock: this.connecting, // 如果正在连接中，认为是锁定状态
      instanceId: this.instanceId
    };
  }

  /**
   * 诊断连接状态
   */
  diagnose() {
    return {
      connected: this.connected,
      connecting: this.connecting,
      socket: !!this.socket,
      reconnectAttempts: this.reconnectAttempts,
      maxReconnectAttempts: this.maxReconnectAttempts,
      heartbeatInterval: !!this.heartbeatInterval,
      instanceId: this.instanceId,
      eventListeners: this.eventListeners.size
    };
  }

  /**
   * 检查是否已连接
   */
  isConnected() {
    return this.connected && this.socket;
  }

  /**
   * 发送消息（兼容页面调用接口）
   */
  sendMessage(conversationId, messageData) {
    // 如果第一个参数是字符串类型，说明是页面调用的聊天消息发送
    if (typeof conversationId === 'string' && messageData) {
      return this.sendChatMessage(conversationId, messageData);
    }
    
    // 否则是内部消息发送调用，第一个参数是type，第二个是payload
    return this.sendInternalMessage(conversationId, messageData || {});
  }

  /**
   * 内部消息发送（原sendMessage方法）
   */
  sendInternalMessage(type, payload = {}) {
    console.log('🔍 发送内部消息检查:', {
      type,
      connected: this.connected,
      socket: !!this.socket,
      connecting: this.connecting
    });

    if (!this.connected || !this.socket) {
      console.warn('❌ WebSocket未连接，无法发送内部消息:', {
        type,
        connected: this.connected,
        socket: !!this.socket,
        connecting: this.connecting
      });
      return false;
    }

    try {
      const message = JSON.stringify({ type, payload });
      this.socket.send({
        data: message,
        success: () => {
          if (type !== 'ping') {
            console.log('📤 发送内部消息成功:', type);
          }
        },
        fail: (error) => {
          console.error('❌ 发送内部消息失败:', type, error);
        }
      });
      return true;
    } catch (error) {
      console.error('❌ 内部消息序列化失败:', error);
      return false;
    }
  }

  /**
   * 标记消息已读（兼容旧版本接口）
   */
  markMessagesAsRead(conversationId, messageIds) {
    return this.markMessagesRead(conversationId, messageIds);
  }

  /**
   * 强制断开连接
   */
  forceDisconnect() {
    console.log('🔌 强制断开WebSocket连接');
    this.disconnect();
  }

  /**
   * 获取WebSocket关闭码描述
   */
  getCloseCodeDescription(code) {
    const codes = {
      1000: 'Normal Closure - 正常关闭',
      1001: 'Going Away - 端点离开',
      1002: 'Protocol Error - 协议错误',
      1003: 'Unsupported Data - 不支持的数据类型',
      1004: 'Reserved - 保留',
      1005: 'No Status Rcvd - 未收到状态码',
      1006: 'Abnormal Closure - 异常关闭',
      1007: 'Invalid frame payload data - 无效帧数据',
      1008: 'Policy Violation - 策略违规',
      1009: 'Message Too Big - 消息过大',
      1010: 'Mandatory Ext. - 缺少必需扩展',
      1011: 'Internal Error - 内部服务器错误',
      1012: 'Service Restart - 服务重启',
      1013: 'Try Again Later - 稍后重试',
      1014: 'Bad Gateway - 网关错误',
      1015: 'TLS Handshake - TLS握手失败'
    };
    return codes[code] || `Unknown Code ${code}`;
  }
}

// 创建全局单例实例
const websocketInstance = WebSocketManager.getInstance();

// 为了兼容性，创建具有预期结构的对象
const websocket = {
  websocket: websocketInstance
};

// WebSocket模块初始化完成
console.log('🔧 WebSocket模块已加载，实例ID:', websocketInstance.instanceId);

// 导出实例和类
export default websocket;
export { WebSocketManager, websocketInstance };

// 页面级混入，用于聊天页面
export const chatMixin = {
  data() {
    return {
      websocketConnected: false,
      conversationId: null
    };
  },

  onLoad(options) {
    if (options.conversationId) {
      this.conversationId = options.conversationId;
    }
    
    // 绑定WebSocket事件
    this.bindWebSocketEvents();
    
    // 如果已连接，直接加入会话
    if (websocketInstance.isConnected() && this.conversationId) {
      this.joinConversation();
    }
  },

  onUnload() {
    // 离开会话
    if (this.conversationId) {
      websocketInstance.leaveConversation();
    }
    
    // 解绑事件
    this.unbindWebSocketEvents();
  },

  methods: {
    bindWebSocketEvents() {
      websocketInstance.on('connected', this.onWebSocketConnected);
      websocketInstance.on('disconnected', this.onWebSocketDisconnected);
      websocketInstance.on('newMessage', this.onNewMessage);
      websocketInstance.on('messageSent', this.onMessageSent);
      websocketInstance.on('messageFailed', this.onMessageFailed);
      websocketInstance.on('userTyping', this.onUserTyping);
      websocketInstance.on('messagesRead', this.onMessagesRead);
      websocketInstance.on('joinedConversation', this.onJoinedConversation);
    },

    unbindWebSocketEvents() {
      websocketInstance.off('connected', this.onWebSocketConnected);
      websocketInstance.off('disconnected', this.onWebSocketDisconnected);
      websocketInstance.off('newMessage', this.onNewMessage);
      websocketInstance.off('messageSent', this.onMessageSent);
      websocketInstance.off('messageFailed', this.onMessageFailed);
      websocketInstance.off('userTyping', this.onUserTyping);
      websocketInstance.off('messagesRead', this.onMessagesRead);
      websocketInstance.off('joinedConversation', this.onJoinedConversation);
    },

    joinConversation() {
      if (this.conversationId && websocketInstance.isConnected()) {
        websocketInstance.joinConversation(this.conversationId);
      }
    },

    // WebSocket事件处理器 - 子页面需要实现
    onWebSocketConnected() {
      console.log('WebSocket连接成功');
      this.websocketConnected = true;
      this.joinConversation();
    },

    onWebSocketDisconnected() {
      console.log('WebSocket连接断开');
      this.websocketConnected = false;
    },

    onNewMessage(data) {
      console.log('收到新消息:', data);
      // 子页面需要实现具体的消息处理逻辑
    },

    onMessageSent(data) {
      console.log('消息发送成功:', data);
      // 子页面需要实现具体的发送成功处理逻辑
    },

    onMessageFailed(data) {
      console.log('消息发送失败:', data);
      // 子页面需要实现具体的发送失败处理逻辑
    },

    onUserTyping(data) {
      console.log('用户输入状态:', data);
      // 子页面需要实现具体的输入状态处理逻辑
    },

    onMessagesRead(data) {
      console.log('消息已读状态更新:', data);
      // 子页面需要实现具体的已读状态处理逻辑
    },

    onJoinedConversation(data) {
      console.log('成功加入会话:', data);
      // 子页面可以实现加入会话后的处理逻辑
    }
  }
};
