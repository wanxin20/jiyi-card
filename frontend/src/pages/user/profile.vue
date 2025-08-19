<template>
  <view class="user-profile-container">
    <!-- 加载状态 -->
    <view v-if="loading" class="loading-container">
      <text>加载中...</text>
    </view>

    <!-- 用户信息 -->
    <view v-else-if="userProfile" class="profile-content">
      <!-- 头部信息 -->
      <view class="profile-header">
        <image
          class="avatar"
          :src="userProfile.profile.avatar || '@/static/images/default-avatar.png'"
          mode="aspectFill"
        />
        <view class="info">
          <view class="name-section">
            <text class="nickname">{{ userProfile.profile.nickname }}</text>
            <text
              v-if="userProfile.verification?.isVerified"
              class="verified-icon"
            >✓</text>
          </view>
          <text v-if="userProfile.profile.bio" class="bio">{{ userProfile.profile.bio }}</text>
          <view class="meta-info">
            <text v-if="userProfile.profile.age" class="age">{{ userProfile.profile.age }}岁</text>
            <text v-if="userProfile.profile.gender && userProfile.profile.gender !== 'unknown'" class="gender">
              {{ userProfile.profile.gender === 'male' ? '男' : '女' }}
            </text>
            <text v-if="userProfile.profile.location?.city" class="location">
              {{ userProfile.profile.location.city }}
            </text>
          </view>
        </view>
      </view>

      <!-- 标签 -->
      <view v-if="userProfile.tags && userProfile.tags.length > 0" class="tags-section">
        <text class="section-title">个人标签</text>
        <view class="tags-list">
          <view
            v-for="tag in userProfile.tags"
            :key="tag._id"
            class="tag-item"
            :style="{ backgroundColor: tag.color + '20', color: tag.color }"
          >
            {{ tag.name }}
          </view>
        </view>
      </view>

      <!-- 职业信息 -->
      <view v-if="userProfile.profile.occupation || userProfile.profile.industry" class="work-section">
        <text class="section-title">职业信息</text>
        <view class="work-info">
          <text v-if="userProfile.profile.occupation" class="occupation">
            {{ userProfile.profile.occupation }}
          </text>
          <text v-if="userProfile.profile.industry" class="industry">
            {{ userProfile.profile.industry }}
          </text>
        </view>
      </view>

      <!-- 名片信息 -->
      <view v-if="userProfile.businessCard" class="business-card-section">
        <text class="section-title">名片信息</text>
        <view class="business-card">
          <text v-if="userProfile.businessCard.company" class="company">
            {{ userProfile.businessCard.company }}
          </text>
          <text v-if="userProfile.businessCard.position" class="position">
            {{ userProfile.businessCard.position }}
          </text>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-buttons">
        <button
          class="friend-btn"
          :class="friendButtonClass"
          :disabled="friendButtonDisabled"
          @click="handleFriendAction"
        >
          {{ friendButtonText }}
        </button>
        <button class="chat-btn" @click="startChat">
          发消息
        </button>
      </view>
    </view>

    <!-- 错误状态 -->
    <view v-else class="error-container">
      <text>用户不存在或已被删除</text>
      <button class="back-btn" @click="goBack">返回</button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { authStore } from '@/store/auth.js'
import { getPublicProfile, sendFriendRequest, getFriends } from '@/api/index.js'

// 响应式数据
const userProfile = ref(null)
const loading = ref(true)
const friendStatus = ref('none') // 'none', 'pending', 'friend'
const userId = ref('')

// 计算属性
const friendButtonClass = computed(() => {
  switch (friendStatus.value) {
    case 'friend':
      return 'added'
    case 'pending':
      return 'pending'
    default:
      return ''
  }
})

const friendButtonText = computed(() => {
  switch (friendStatus.value) {
    case 'friend':
      return '已是好友'
    case 'pending':
      return '已发送'
    default:
      return '加为好友'
  }
})

const friendButtonDisabled = computed(() => {
  return friendStatus.value === 'friend' || friendStatus.value === 'pending'
})

// 获取用户资料
const fetchUserProfile = async () => {
  try {
    loading.value = true
    const response = await getPublicProfile(userId.value)
    
    if (response.code === 200) {
      userProfile.value = response.data
      // 检查好友状态
      await checkFriendStatus()
    }
  } catch (error) {
    console.error('获取用户资料失败:', error)
    uni.showToast({
      title: '获取用户信息失败',
      icon: 'none'
    })
  } finally {
    loading.value = false
  }
}

// 检查好友状态
const checkFriendStatus = async () => {
  try {
    // 这里可以调用API检查好友状态
    // 暂时设置为 'none'
    friendStatus.value = 'none'
  } catch (error) {
    console.error('检查好友状态失败:', error)
  }
}

// 处理好友操作
const handleFriendAction = async () => {
  if (friendStatus.value !== 'none') return

  try {
    uni.showLoading({ title: '发送中...' })
    
    const response = await sendFriendRequest({
      targetUserId: userId.value,
      message: `你好，我是${authStore.user?.profile?.nickname || '用户'}`
    })
    
    if (response.code === 200) {
      friendStatus.value = 'pending'
      uni.showToast({
        title: '好友请求已发送',
        icon: 'success'
      })
    }
  } catch (error) {
    console.error('发送好友请求失败:', error)
    uni.showToast({
      title: error.message || '发送失败',
      icon: 'none'
    })
  } finally {
    uni.hideLoading()
  }
}

// 开始聊天
const startChat = () => {
  // 这里可以跳转到聊天页面
  uni.showToast({
    title: '聊天功能开发中',
    icon: 'none'
  })
}

// 返回
const goBack = () => {
  uni.navigateBack()
}

// 初始化
onMounted(() => {
  // 获取页面参数
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  const options = currentPage.options
  
  if (options.userId) {
    userId.value = options.userId
    fetchUserProfile()
  } else {
    uni.showToast({
      title: '用户ID缺失',
      icon: 'none'
    })
    setTimeout(goBack, 1500)
  }
})
</script>

<style lang="scss" scoped>
.user-profile-container {
  min-height: 100vh;
  background: #f5f5f5;
}

.loading-container, .error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 80vh;
  color: #666;
  
  .back-btn {
    margin-top: 30rpx;
    padding: 20rpx 40rpx;
    background: #007AFF;
    color: #fff;
    border: none;
    border-radius: 25rpx;
    font-size: 28rpx;
  }
}

.profile-content {
  padding: 30rpx;
}

.profile-header {
  display: flex;
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx;
  margin-bottom: 30rpx;

  .avatar {
    width: 120rpx;
    height: 120rpx;
    border-radius: 60rpx;
    margin-right: 30rpx;
  }

  .info {
    flex: 1;

    .name-section {
      display: flex;
      align-items: center;
      margin-bottom: 15rpx;

      .nickname {
        font-size: 36rpx;
        font-weight: 600;
        color: #333;
        margin-right: 15rpx;
      }

      .verified-icon {
        font-size: 24rpx;
        color: #1AAD19;
        font-weight: bold;
      }
    }

    .bio {
      font-size: 28rpx;
      color: #666;
      line-height: 1.4;
      margin-bottom: 15rpx;
    }

    .meta-info {
      display: flex;
      gap: 20rpx;

      .age, .gender, .location {
        font-size: 24rpx;
        color: #999;
        padding: 8rpx 16rpx;
        background: #f5f5f5;
        border-radius: 15rpx;
      }
    }
  }
}

.tags-section, .work-section, .business-card-section {
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx;
  margin-bottom: 30rpx;

  .section-title {
    font-size: 32rpx;
    font-weight: 600;
    color: #333;
    margin-bottom: 25rpx;
  }

  .tags-list {
    display: flex;
    flex-wrap: wrap;
    gap: 15rpx;

    .tag-item {
      padding: 12rpx 20rpx;
      border-radius: 20rpx;
      font-size: 24rpx;
    }
  }

  .work-info {
    .occupation, .industry {
      display: block;
      font-size: 28rpx;
      color: #666;
      margin-bottom: 10rpx;
    }
  }

  .business-card {
    .company, .position {
      display: block;
      font-size: 28rpx;
      color: #666;
      margin-bottom: 10rpx;
    }

    .company {
      font-weight: 600;
      color: #333;
    }
  }
}

.action-buttons {
  display: flex;
  gap: 20rpx;
  padding: 30rpx 0;

  .friend-btn, .chat-btn {
    flex: 1;
    height: 80rpx;
    border: none;
    border-radius: 25rpx;
    font-size: 30rpx;
    font-weight: 600;
  }

  .friend-btn {
    background: #007AFF;
    color: #fff;

    &.added, &.pending {
      background: #f5f5f5;
      color: #999;
    }

    &:disabled {
      background: #f5f5f5;
      color: #999;
    }
  }

  .chat-btn {
    background: #fff;
    color: #007AFF;
    border: 2rpx solid #007AFF;
  }
}
</style>
