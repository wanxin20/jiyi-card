<template>
  <view class="profile-container">
    <!-- 头部信息 -->
    <view class="profile-header">
      <view class="avatar-section">
        <view class="avatar-container" @click="chooseAvatar">
          <image 
            class="avatar" 
            :src="userInfo.profile?.avatar || '/static/default-avatar.png'" 
            mode="aspectFill"
          />
          <view class="avatar-edit">
            <text>编辑</text>
          </view>
        </view>
      </view>
      
      <view class="user-info">
        <view class="nickname">{{ userInfo.profile?.nickname || '未设置昵称' }}</view>
        <view class="user-id">ID: {{ userInfo.id }}</view>
        <view class="bio">{{ userInfo.profile?.bio || '这个人很懒，什么都没写~' }}</view>
      </view>
    </view>

    <!-- 统计信息 -->
    <view class="stats-section">
      <view class="stat-item">
        <view class="stat-number">{{ stats.social?.friendCount || 0 }}</view>
        <view class="stat-label">好友</view>
      </view>
      <view class="stat-item">
        <view class="stat-number">{{ stats.social?.messageCount || 0 }}</view>
        <view class="stat-label">消息</view>
      </view>
      <view class="stat-item">
        <view class="stat-number">{{ Math.round(stats.profile?.completeness || 0) }}%</view>
        <view class="stat-label">完整度</view>
      </view>
    </view>

    <!-- 标签展示 -->
    <view class="tags-section" v-if="userInfo.tags && userInfo.tags.length > 0">
      <view class="section-title">我的标签</view>
      <view class="tags-container">
        <view 
          class="tag-item"
          v-for="tag in userInfo.tags"
          :key="tag.tagId"
          :style="{ backgroundColor: tag.color }"
        >
          {{ tag.name }}
        </view>
      </view>
    </view>

    <!-- 功能菜单 -->
    <view class="menu-section">
      <view class="menu-group">
        <view class="menu-item" @click="editProfile">
          <view class="menu-icon">👤</view>
          <view class="menu-text">编辑资料</view>
          <view class="menu-arrow">></view>
        </view>
        <view class="menu-item" @click="editBusinessCard">
          <view class="menu-icon">📇</view>
          <view class="menu-text">名片设置</view>
          <view class="menu-arrow">></view>
        </view>
        <view class="menu-item" @click="editTags">
          <view class="menu-icon">🏷️</view>
          <view class="menu-text">标签管理</view>
          <view class="menu-arrow">></view>
        </view>
      </view>

      <view class="menu-group">
        <view class="menu-item" @click="aiSettings">
          <view class="menu-icon">🤖</view>
          <view class="menu-text">AI助手设置</view>
          <view class="menu-arrow">></view>
        </view>
        <view class="menu-item" @click="privacySettings">
          <view class="menu-icon">🔒</view>
          <view class="menu-text">隐私设置</view>
          <view class="menu-arrow">></view>
        </view>
        <view class="menu-item" @click="verification" v-if="!userInfo.verification?.isVerified">
          <view class="menu-icon">✅</view>
          <view class="menu-text">实名认证</view>
          <view class="menu-badge">未认证</view>
          <view class="menu-arrow">></view>
        </view>
      </view>

      <view class="menu-group">
        <view class="menu-item" @click="aboutApp">
          <view class="menu-icon">ℹ️</view>
          <view class="menu-text">关于记忆Card</view>
          <view class="menu-arrow">></view>
        </view>
        <view class="menu-item danger" @click="logout">
          <view class="menu-icon">🚪</view>
          <view class="menu-text">退出登录</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { authStore } from '@/store/auth.js'
import { getUserStats, uploadImage } from '@/api/index.js'

const userInfo = ref(authStore.user || {})
const stats = reactive({
  profile: {},
  social: {}
})

// 加载用户统计信息
const loadStats = async () => {
  try {
    const response = await getUserStats()
    if (response.code === 200) {
      Object.assign(stats, response.data)
    }
  } catch (error) {
    console.error('加载统计信息失败:', error)
  }
}

// 选择头像
const chooseAvatar = () => {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      try {
        uni.showLoading({ title: '上传中...' })
        
        // 上传头像
        const uploadResult = await uploadImage(res.tempFilePaths[0], 'avatar')
        if (uploadResult.code === 200) {
          // 更新用户信息
          userInfo.value.profile.avatar = uploadResult.data.url
          authStore.updateUser(userInfo.value)
          
          uni.showToast({
            title: '头像更新成功',
            icon: 'success'
          })
        }
      } catch (error) {
        console.error('头像上传失败:', error)
        uni.showToast({
          title: '头像上传失败',
          icon: 'none'
        })
      } finally {
        uni.hideLoading()
      }
    }
  })
}

// 编辑资料
const editProfile = () => {
  uni.navigateTo({
    url: '/pages/profile/edit-profile'
  })
}

// 编辑名片
const editBusinessCard = () => {
  uni.navigateTo({
    url: '/pages/business-card/edit-card'
  })
}

// 标签管理
const editTags = () => {
  uni.navigateTo({
    url: '/pages/tags/manage-tags'
  })
}

// AI设置
const aiSettings = () => {
  uni.navigateTo({
    url: '/pages/settings/ai-settings'
  })
}

// 隐私设置
const privacySettings = () => {
  uni.navigateTo({
    url: '/pages/settings/privacy-settings'
  })
}

// 实名认证
const verification = () => {
  uni.navigateTo({
    url: '/pages/verification/verification'
  })
}

// 关于应用
const aboutApp = () => {
  uni.navigateTo({
    url: '/pages/about/about'
  })
}

// 退出登录
const logout = () => {
  uni.showModal({
    title: '确认退出',
    content: '确定要退出登录吗？',
    success: (res) => {
      if (res.confirm) {
        authStore.logout()
      }
    }
  })
}

// 页面加载
onMounted(() => {
  loadStats()
})

// 监听用户信息更新
uni.$on('user_info_updated', (newUserInfo) => {
  userInfo.value = newUserInfo
})
</script>

<style lang="scss" scoped>
.profile-container {
  background: #f5f5f5;
  min-height: 100vh;
}

.profile-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 60rpx 40rpx 40rpx;
  color: white;

  .avatar-section {
    display: flex;
    justify-content: center;
    margin-bottom: 30rpx;

    .avatar-container {
      position: relative;

      .avatar {
        width: 120rpx;
        height: 120rpx;
        border-radius: 60rpx;
        border: 4rpx solid rgba(255, 255, 255, 0.3);
      }

      .avatar-edit {
        position: absolute;
        bottom: -10rpx;
        right: -10rpx;
        background: rgba(0, 0, 0, 0.6);
        border-radius: 20rpx;
        padding: 8rpx 16rpx;
        font-size: 20rpx;
      }
    }
  }

  .user-info {
    text-align: center;

    .nickname {
      font-size: 36rpx;
      font-weight: bold;
      margin-bottom: 10rpx;
    }

    .user-id {
      font-size: 24rpx;
      opacity: 0.8;
      margin-bottom: 20rpx;
    }

    .bio {
      font-size: 26rpx;
      opacity: 0.9;
      line-height: 1.4;
    }
  }
}

.stats-section {
  display: flex;
  background: white;
  margin: -20rpx 30rpx 30rpx;
  border-radius: 20rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.1);

  .stat-item {
    flex: 1;
    text-align: center;
    padding: 30rpx 20rpx;

    .stat-number {
      font-size: 32rpx;
      font-weight: bold;
      color: #333;
      margin-bottom: 10rpx;
    }

    .stat-label {
      font-size: 24rpx;
      color: #666;
    }
  }
}

.tags-section {
  margin: 0 30rpx 30rpx;

  .section-title {
    font-size: 28rpx;
    font-weight: 600;
    color: #333;
    margin-bottom: 20rpx;
  }

  .tags-container {
    display: flex;
    flex-wrap: wrap;
    gap: 16rpx;

    .tag-item {
      padding: 12rpx 24rpx;
      border-radius: 30rpx;
      color: white;
      font-size: 24rpx;
      font-weight: 500;
    }
  }
}

.menu-section {
  .menu-group {
    background: white;
    margin: 0 30rpx 20rpx;
    border-radius: 20rpx;
    overflow: hidden;

    .menu-item {
      display: flex;
      align-items: center;
      padding: 30rpx;
      border-bottom: 1rpx solid #f0f0f0;
      transition: background-color 0.2s;

      &:last-child {
        border-bottom: none;
      }

      &:active {
        background: #f8f8f8;
      }

      &.danger {
        .menu-text {
          color: #ff4757;
        }
      }

      .menu-icon {
        font-size: 32rpx;
        margin-right: 20rpx;
        width: 40rpx;
        text-align: center;
      }

      .menu-text {
        flex: 1;
        font-size: 28rpx;
        color: #333;
      }

      .menu-badge {
        background: #ff4757;
        color: white;
        font-size: 20rpx;
        padding: 4rpx 12rpx;
        border-radius: 20rpx;
        margin-right: 10rpx;
      }

      .menu-arrow {
        font-size: 24rpx;
        color: #ccc;
      }
    }
  }
}
</style>
