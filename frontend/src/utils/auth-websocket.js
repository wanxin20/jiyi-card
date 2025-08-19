/**
 * 认证与WebSocket连接管理
 * 处理登录时自动建立WebSocket连接，登出时断开连接
 */

import websocket, { websocketInstance } from './websocket.js';

/**
 * 认证WebSocket管理器
 */
class AuthWebSocketManager {
  constructor() {
    this.isInitialized = false;
    this.loginStatusCheckInterval = null;
    this.autoConnectEnabled = true;
  }

  /**
   * 初始化认证WebSocket管理
   */
  init() {
    if (this.isInitialized) {
      return;
    }

    console.log('🔐 初始化认证WebSocket管理器');
    
    // 检查当前登录状态
    this.checkAndConnect();
    
    // 监听应用生命周期
    this.setupAppLifecycleListeners();
    
    // 设置定期检查登录状态（防止token变化未被检测到）
    this.startLoginStatusCheck();
    
    this.isInitialized = true;
  }

  /**
   * 检查登录状态并连接WebSocket
   */
  async checkAndConnect() {
    const token = uni.getStorageSync('accessToken');
    
    if (token && this.autoConnectEnabled) {
      // 检查是否已连接或正在连接
      if (websocketInstance.isConnected()) {
        console.log('✅ WebSocket已连接，无需重复连接');
        return;
      }
      
      if (websocketInstance.connecting) {
        console.log('⏳ WebSocket正在连接中，等待连接完成');
        return;
      }
      
      console.log('🔐 检测到有效token，自动连接WebSocket');
      
      try {
        await this.connectWithRetry();
      } catch (error) {
        console.error('❌ 自动连接WebSocket失败:', error);
        
        // 连接失败时，延迟重试
        setTimeout(() => {
          if (uni.getStorageSync('accessToken')) {
            this.checkAndConnect();
          }
        }, 5000);
      }
    } else if (!token) {
      console.log('🔐 未检测到token，断开WebSocket连接');
      this.disconnectWebSocket();
    }
  }

  /**
   * 带重试的连接方法
   */
  async connectWithRetry(maxRetries = 3) {
    let attempts = 0;
    
    while (attempts < maxRetries) {
      try {
        await websocketInstance.connect();
        console.log('✅ WebSocket连接成功');
        return;
      } catch (error) {
        attempts++;
        console.warn(`⚠️ WebSocket连接失败，重试 ${attempts}/${maxRetries}:`, error);
        
        if (attempts < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 2000 * attempts));
        } else {
          throw error;
        }
      }
    }
  }

  /**
   * 断开WebSocket连接
   */
  disconnectWebSocket() {
    if (websocketInstance.isConnected()) {
      console.log('🔌 主动断开WebSocket连接');
      websocketInstance.disconnect();
    }
  }

  /**
   * 设置应用生命周期监听器
   */
  setupAppLifecycleListeners() {
    // 应用显示时检查连接状态
    uni.onAppShow(() => {
      console.log('📱 应用回到前台，检查WebSocket连接状态');
      
      // 延迟检查，确保应用完全恢复
      setTimeout(() => {
        this.checkAndConnect();
      }, 1000);
    });

    // 应用隐藏时不断开连接，保持接收消息
    uni.onAppHide(() => {
      console.log('📱 应用进入后台，保持WebSocket连接');
    });

    // 监听存储变化（token变化）
    uni.onStorageChange((result) => {
      if (result.key === 'accessToken') {
        console.log('🔐 检测到token变化，重新检查连接状态');
        
        // 延迟检查，避免频繁操作
        setTimeout(() => {
          this.checkAndConnect();
        }, 500);
      }
    });
  }

  /**
   * 启动登录状态定期检查
   */
  startLoginStatusCheck() {
    // 每30秒检查一次登录状态
    this.loginStatusCheckInterval = setInterval(() => {
      const token = uni.getStorageSync('accessToken');
      
      if (token && !websocketInstance.isConnected() && this.autoConnectEnabled) {
        console.log('🔄 定期检查：发现未连接WebSocket，尝试连接');
        this.checkAndConnect();
      } else if (!token && websocketInstance.isConnected()) {
        console.log('🔄 定期检查：发现token已失效，断开WebSocket');
        this.disconnectWebSocket();
      }
    }, 30000);
  }

  /**
   * 停止登录状态检查
   */
  stopLoginStatusCheck() {
    if (this.loginStatusCheckInterval) {
      clearInterval(this.loginStatusCheckInterval);
      this.loginStatusCheckInterval = null;
    }
  }

  /**
   * 手动触发登录连接
   */
  async onLogin(token) {
    console.log('🔐 用户登录，建立WebSocket连接');
    
    if (token) {
      // 确保token已保存
      uni.setStorageSync('accessToken', token);
    }
    
    try {
      await this.connectWithRetry();
      
      // 连接成功后的处理
      this.onConnectionEstablished();
      
      return true;
    } catch (error) {
      console.error('❌ 登录后建立WebSocket连接失败:', error);
      
      // 显示连接失败提示
      uni.showToast({
        title: '连接服务器失败，部分功能可能受限',
        icon: 'none',
        duration: 3000
      });
      
      return false;
    }
  }

  /**
   * 手动触发登出断开
   */
  onLogout() {
    console.log('🔐 用户登出，断开WebSocket连接');
    
    // 断开WebSocket连接
    this.disconnectWebSocket();
    
    // 清除token
    uni.removeStorageSync('accessToken');
  }

  /**
   * 连接建立后的处理
   */
  onConnectionEstablished() {
    console.log('🎉 WebSocket连接建立成功');
    
    // 获取在线好友列表
    websocketInstance.getOnlineFriends();
    
    // 通知全局WebSocket已准备就绪
    uni.$emit('websocket_ready');
    
    // 显示连接成功提示
    uni.showToast({
      title: '已连接到服务器',
      icon: 'success',
      duration: 2000
    });
  }

  /**
   * 启用/禁用自动连接
   */
  setAutoConnect(enabled) {
    this.autoConnectEnabled = enabled;
    console.log('🔧 自动连接设置:', enabled ? '启用' : '禁用');
    
    if (enabled) {
      this.checkAndConnect();
    } else {
      this.disconnectWebSocket();
    }
  }

  /**
   * 获取连接状态信息
   */
  getStatus() {
    return {
      initialized: this.isInitialized,
      autoConnectEnabled: this.autoConnectEnabled,
      hasToken: !!uni.getStorageSync('accessToken'),
      websocketStatus: websocketInstance.getStatus()
    };
  }

  /**
   * 销毁管理器
   */
  destroy() {
    console.log('🗑️ 销毁认证WebSocket管理器');
    
    this.stopLoginStatusCheck();
    this.disconnectWebSocket();
    this.isInitialized = false;
  }

  /**
   * 强制重连WebSocket
   */
  async forceReconnect() {
    console.log('🔄 强制重连WebSocket');
    
    // 先断开现有连接
    this.disconnectWebSocket();
    
    // 等待一秒后重新连接
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 重新检查并连接
    await this.checkAndConnect();
  }

  /**
   * 测试WebSocket连接
   */
  async testConnection() {
    console.log('🧪 测试WebSocket连接');
    
    const token = uni.getStorageSync('accessToken');
    if (!token) {
      throw new Error('没有认证令牌');
    }
    
    try {
      await websocketInstance.connect();
      
      // 发送测试ping
      const success = websocketInstance.sendInternalMessage('ping', { test: true });
      
      if (success) {
        console.log('✅ WebSocket连接测试成功');
        return {
          success: true,
          status: websocketInstance.getStatus()
        };
      } else {
        throw new Error('发送测试消息失败');
      }
    } catch (error) {
      console.error('❌ WebSocket连接测试失败:', error);
      return {
        success: false,
        error: error.message,
        status: websocketInstance.getStatus()
      };
    }
  }
}

// 创建全局实例
const authWebSocket = new AuthWebSocketManager();

// 导出实例
export default authWebSocket;

// 自动初始化（在应用启动时）
setTimeout(() => {
  authWebSocket.init();
}, 100);
