<template>
  <view class="login-container">
    <!-- 背景装饰 -->
    <view class="bg-decoration">
      <view class="circle circle-1"></view>
      <view class="circle circle-2"></view>
      <view class="circle circle-3"></view>
    </view>

    <!-- 主要内容 -->
    <view class="content">
      <!-- Logo和标题 -->
      <view class="header">
        <view class="logo">
          <image src="/static/logo.png" mode="aspectFit" />
        </view>
        <view class="title">记忆Card</view>
        <view class="subtitle">遇见有趣的灵魂</view>
      </view>

      <!-- 登录表单 -->
      <view class="login-form">
        <view class="welcome-text">
          <text class="welcome-title">欢迎来到记忆Card</text>
          <text class="welcome-desc">通过微信快速登录，开始你的交友之旅</text>
        </view>

        <!-- 微信登录按钮 -->
        <button 
          class="wechat-login-btn"
          :class="{ 'loading': authStore.loading }"
          :disabled="authStore.loading"
          @click="handleWechatLogin"
        >
          <view class="btn-content">
            <image 
              v-if="!authStore.loading" 
              class="wechat-icon" 
              src="/static/wechat-icon.png" 
            />
            <view
              v-if="authStore.loading"
              class="loading-spinner"
            >
              <text class="loading-text">登录中...</text>
            </view>
            <text v-if="!authStore.loading" class="btn-text">微信快速登录</text>
          </view>
        </button>

        <!-- 登录说明 -->
        <view class="login-tips">
          <text class="tip-text">登录即表示同意</text>
          <text class="link-text" @click="showUserAgreement">《用户协议》</text>
          <text class="tip-text">和</text>
          <text class="link-text" @click="showPrivacyPolicy">《隐私政策》</text>
        </view>
      </view>

      <!-- 功能介绍 -->
      <view class="features">
        <view class="feature-item">
          <view class="feature-icon">🎯</view>
          <view class="feature-text">精准匹配</view>
        </view>
        <view class="feature-item">
          <view class="feature-icon">🤖</view>
          <view class="feature-text">AI助手</view>
        </view>
        <view class="feature-item">
          <view class="feature-icon">💬</view>
          <view class="feature-text">智能聊天</view>
        </view>
        <view class="feature-item">
          <view class="feature-icon">📇</view>
          <view class="feature-text">名片交换</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { authStore } from '@/store/auth.js'

const loadingText = ref({
  contentdown: '登录中',
  contentrefresh: '登录中',
  contentnomore: '登录完成'
})

// 处理微信登录
const handleWechatLogin = async () => {
  const result = await authStore.wechatLogin()
  
  if (result.success) {
    // 登录成功，确保状态同步后再跳转
    console.log('登录成功，用户信息:', result.user)
    
    // 如果是新用户，不需要跳转到主页，wechatLogin 方法会处理跳转
    if (!result.isNewUser) {
      // 等待状态完全同步
      await new Promise(resolve => setTimeout(resolve, 500))
      
      // 使用 reLaunch 清空页面栈并跳转到主页
      uni.reLaunch({
        url: '/pages/index/index'
      })
    }
  }
}

// 处理登录错误
const handleLoginError = (error) => {
  console.error('登录失败:', error)
  uni.showToast({
    title: error.message || '登录失败，请重试',
    icon: 'none',
    duration: 2000
  })
}

// 显示用户协议
const showUserAgreement = () => {
  uni.navigateTo({
    url: '/pages/agreement/user-agreement'
  })
}

// 显示隐私政策
const showPrivacyPolicy = () => {
  uni.navigateTo({
    url: '/pages/agreement/privacy-policy'
  })
}

// 页面加载时初始化store
authStore.init()
</script>

<style lang="scss" scoped>
.login-container {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  position: relative;
  overflow: hidden;
}

.bg-decoration {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;

  .circle {
    position: absolute;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    animation: float 6s ease-in-out infinite;

    &.circle-1 {
      width: 100rpx;
      height: 100rpx;
      top: 10%;
      left: 10%;
      animation-delay: 0s;
    }

    &.circle-2 {
      width: 60rpx;
      height: 60rpx;
      top: 20%;
      right: 20%;
      animation-delay: 2s;
    }

    &.circle-3 {
      width: 80rpx;
      height: 80rpx;
      bottom: 30%;
      left: 20%;
      animation-delay: 4s;
    }
  }
}

@keyframes float {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-20px);
  }
}

.content {
  position: relative;
  z-index: 2;
  padding: 120rpx 60rpx 60rpx;
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.header {
  text-align: center;
  margin-bottom: 100rpx;

  .logo {
    width: 120rpx;
    height: 120rpx;
    margin: 0 auto 40rpx;

    image {
      width: 100%;
      height: 100%;
      border-radius: 20rpx;
    }
  }

  .title {
    font-size: 48rpx;
    font-weight: bold;
    color: #ffffff;
    margin-bottom: 20rpx;
  }

  .subtitle {
    font-size: 28rpx;
    color: rgba(255, 255, 255, 0.8);
  }
}

.login-form {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;

  .welcome-text {
    text-align: center;
    margin-bottom: 80rpx;

    .welcome-title {
      display: block;
      font-size: 32rpx;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 20rpx;
    }

    .welcome-desc {
      display: block;
      font-size: 26rpx;
      color: rgba(255, 255, 255, 0.7);
      line-height: 1.5;
    }
  }

  .wechat-login-btn {
    background: #ffffff;
    border-radius: 50rpx;
    height: 100rpx;
    margin: 0 auto 40rpx;
    width: 100%;
    max-width: 500rpx;
    border: none;
    box-shadow: 0 8rpx 20rpx rgba(0, 0, 0, 0.1);
    transition: all 0.3s ease;

    &:active {
      transform: translateY(2rpx);
      box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.15);
    }

    &.loading {
      background: rgba(255, 255, 255, 0.9);
    }

    .btn-content {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;

      .wechat-icon {
        width: 40rpx;
        height: 40rpx;
        margin-right: 20rpx;
      }

      .btn-text {
        font-size: 32rpx;
        font-weight: 600;
        color: #333333;
      }

      .loading-spinner {
        display: flex;
        align-items: center;
        
        .loading-text {
          font-size: 32rpx;
          font-weight: 600;
          color: #666666;
        }
      }
    }
  }

  .login-tips {
    text-align: center;
    font-size: 24rpx;
    color: rgba(255, 255, 255, 0.7);
    line-height: 1.5;

    .link-text {
      color: #ffffff;
      text-decoration: underline;
    }
  }
}

.features {
  display: flex;
  justify-content: space-around;
  padding: 40rpx 0;
  border-top: 1rpx solid rgba(255, 255, 255, 0.2);

  .feature-item {
    display: flex;
    flex-direction: column;
    align-items: center;

    .feature-icon {
      font-size: 32rpx;
      margin-bottom: 10rpx;
    }

    .feature-text {
      font-size: 24rpx;
      color: rgba(255, 255, 255, 0.8);
    }
  }
}
</style>
