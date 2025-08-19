import { reactive } from 'vue'
import { login, getCurrentUser, logout } from '@/api/index.js'
import { getWechatUserInfo } from '@/utils/request.js'
import { websocketInstance as socketStore } from '@/utils/websocket.js'

// 用户状态管理
export const authStore = reactive({
  // 状态
  isLoggedIn: false,
  user: null,
  token: null,
  loading: false,

  // 初始化状态
  init() {
    const token = uni.getStorageSync('accessToken')
    const user = uni.getStorageSync('userInfo')
    
    console.log('AuthStore初始化 - token:', token ? '存在' : '不存在')
    console.log('AuthStore初始化 - user:', user ? '存在' : '不存在')
    
    if (token && user) {
      this.token = token
      try {
        this.user = JSON.parse(user)
        this.isLoggedIn = true
        console.log('AuthStore初始化成功 - 用户:', this.user.profile?.nickname || this.user.nickname)
        
        // 用户已登录，立即建立WebSocket连接
        this.initializeSocket()
      } catch (error) {
        console.error('解析用户信息失败:', error)
        // 清除损坏的数据
        uni.removeStorageSync('accessToken')
        uni.removeStorageSync('userInfo')
      }
    } else {
      console.log('AuthStore初始化 - 用户未登录')
    }
  },

  // 微信登录
  async wechatLogin() {
    try {
      this.loading = true
      
      // 获取微信登录信息
      const { code, userInfo } = await getWechatUserInfo()
      
      // 调用后端登录接口
      const response = await login({
        code,
        userInfo
      })

      if (response.code === 200) {
        const { accessToken, isNewUser } = response.data
        
        // 先保存token
        this.token = accessToken
        this.isLoggedIn = true
        uni.setStorageSync('accessToken', accessToken)
        
        // 获取最新的用户信息
        const userInfo = await this.fetchUserInfo()
        if (!userInfo) {
          throw new Error('获取用户信息失败')
        }
        
        // 建立WebSocket连接
        this.initializeSocket()
        
        // 如果是新用户，跳转到设置用户名页面
        if (isNewUser) {
          uni.redirectTo({
            url: '/pages/login/set-nickname'
          })
        } else {
          uni.showToast({
            title: '登录成功',
            icon: 'success'
          })
        }

        return { success: true, user: userInfo, isNewUser }
      } else {
        throw new Error(response.message || '登录失败')
      }
    } catch (error) {
      console.error('微信登录失败:', error)
      uni.showToast({
        title: error.message || '登录失败',
        icon: 'none'
      })
      return { success: false, error }
    } finally {
      this.loading = false
    }
  },

  // 获取用户信息
  async fetchUserInfo() {
    try {
      const response = await getCurrentUser()
      if (response.code === 200) {
        this.user = response.data
        uni.setStorageSync('userInfo', JSON.stringify(response.data))
        return response.data
      }
    } catch (error) {
      console.error('获取用户信息失败:', error)
      // 如果获取用户信息失败，可能token已过期
      if (error.code === 401) {
        this.logout()
      }
    }
  },

  // 退出登录
  async logout() {
    try {
      // 调用后端退出接口
      await logout()
    } catch (error) {
      console.error('退出登录失败:', error)
    } finally {
      // 断开WebSocket连接
      this.disconnectSocket()
      
      // 清除本地状态
      this.user = null
      this.token = null
      this.isLoggedIn = false
      
      // 清除存储
      uni.clearStorageSync()
      
      // 跳转到登录页
      uni.navigateTo({
        url: '/pages/login/login'
      })
    }
  },

  // 检查登录状态
  checkLoginStatus() {
    return this.isLoggedIn && this.token && this.user
  },

  // 更新用户信息
  updateUser(userData) {
    this.user = { ...this.user, ...userData }
    uni.setStorageSync('userInfo', JSON.stringify(this.user))
  },

  // 初始化WebSocket连接（优化版本，避免重复连接）
  async initializeSocket() {
    if (this.checkLoginStatus()) {
      // 检查是否已经连接或正在连接
      if (socketStore.isConnected()) {
        console.log('✅ WebSocket已连接，无需重新初始化')
        return
      }
      
      if (socketStore.connecting) {
        console.log('⏳ WebSocket正在连接中，等待连接完成')
        return
      }
      
      console.log('🔗 开始建立WebSocket连接...')
      try {
        await socketStore.init()
        console.log('✅ WebSocket连接建立成功')
      } catch (error) {
        console.error('❌ WebSocket连接建立失败:', error)
        // 连接失败不影响用户正常使用，会自动降级到HTTP轮询
      }
    }
  },

  // 断开WebSocket连接
  disconnectSocket() {
    console.log('🔌 断开WebSocket连接')
    socketStore.forceDisconnect()
  }
})

// 页面进入时检查登录状态的mixin
export const authMixin = {
  onShow() {
    if (!authStore.checkLoginStatus()) {
      uni.showModal({
        title: '提示',
        content: '请先登录',
        showCancel: false,
        success: () => {
          uni.navigateTo({
            url: '/pages/login/login'
          })
        }
      })
    }
  }
}
