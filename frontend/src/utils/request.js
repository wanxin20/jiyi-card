const baseUrl = import.meta.env.VITE_BASE_URL || 'http://localhost:3000'

export const request = ({
  url,
  method = 'GET',
  data,
  showLoading = false,
  showError = true
}) => {
  let header = {
    'Content-Type': 'application/json'
  }

  // 显示加载中
  if (showLoading) {
    uni.showLoading({
      title: '加载中...'
    })
  }

  // 添加认证Token
  const accessToken = uni.getStorageSync("accessToken")
  if (accessToken) {
    header['Authorization'] = `Bearer ${accessToken}`
  }

  return new Promise((resolve, reject) => {
    // 构建请求配置
    const requestConfig = {
      url: baseUrl + url,
      method,
      header,
    }
    
    // 只有非GET请求才添加data参数
    if (method.toUpperCase() !== 'GET' && data) {
      requestConfig.data = data
    }
    
    uni.request({
      ...requestConfig,
      success(res) {
        if (showLoading) {
          uni.hideLoading()
        }

        const { data: responseData, statusCode } = res

        // 处理HTTP状态码错误
        if (statusCode >= 400) {
          const errorMessage = responseData?.message || `HTTP错误: ${statusCode}`
          
          if (showError) {
            uni.showToast({
              icon: "none",
              title: errorMessage,
              duration: 2000
            })
          }

          reject({
            code: statusCode,
            message: errorMessage,
            data: responseData
          })
          return
        }

        // 处理业务逻辑错误 (200: 成功, 201: 创建成功)
        if (responseData.code && responseData.code !== 200 && responseData.code !== 201) {
          // 401未授权 - 清除token并跳转登录
          if (responseData.code === 401) {
            uni.clearStorageSync()
            if (showError) {
              uni.showToast({
                icon: "none",
                title: responseData.message || '登录已过期，请重新登录',
                success() {
                  setTimeout(() => {
                    uni.navigateTo({
                      url: '/pages/login/login'
                    })
                  }, 1000)
                }
              })
            }
            reject(responseData)
            return
          }

          // 其他业务错误
          if (showError) {
            uni.showToast({
              icon: "none",
              title: responseData.message || '请求失败',
              duration: 2000
            })
          }

          reject(responseData)
          return
        }

        // 成功响应
        resolve(responseData)
      },
      fail(err) {
        if (showLoading) {
          uni.hideLoading()
        }

        const errorMessage = err.errMsg || '网络连接失败'

        if (showError) {
          uni.showToast({
            icon: "none",
            title: errorMessage,
            duration: 2000
          })
        }

        reject({
          code: -1,
          message: errorMessage,
          data: err
        })
      }
    })
  })
}

// 微信登录的辅助方法 (使用新版 getUserProfile API)
export const getWechatUserInfo = () => {
  return new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: function (loginRes) {
        if (loginRes.code) {
          // 使用新版 getUserProfile 获取用户信息
          uni.getUserProfile({
            desc: '用于完善用户资料',
            success: function (infoRes) {
              resolve({
                code: loginRes.code,
                userInfo: infoRes.userInfo
              })
            },
            fail: function (err) {
              // 如果用户拒绝授权，提供默认信息
              console.warn('用户拒绝授权或获取用户信息失败:', err)
              resolve({
                code: loginRes.code,
                userInfo: {
                  nickName: '微信用户',
                  avatarUrl: '',
                  gender: 0,
                  city: '',
                  province: '',
                  country: 'China'
                }
              })
            }
          })
        } else {
          reject(new Error('获取微信登录code失败'))
        }
      },
      fail: function (err) {
        reject(err)
      }
    })
  })
}

// Socket.io连接辅助方法
export const createSocketConnection = () => {
  const token = uni.getStorageSync("accessToken")
  if (!token) {
    throw new Error('需要登录才能建立Socket连接')
  }

  // 这里需要引入socket.io-client库
  // import io from 'socket.io-client'
  
  const socketUrl = import.meta.env.VITE_SOCKET_URL || baseUrl
  
  // 暂时返回配置，实际使用时需要socket.io-client
  return {
    url: socketUrl,
    options: {
      auth: {
        token: token
      },
      transports: ['websocket', 'polling']
    }
  }
}