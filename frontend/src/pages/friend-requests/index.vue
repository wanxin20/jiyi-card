<template>
  <view class="flex flex-col w-full h-[100vh] bg-gray-100">
    <!-- 顶部导航栏 -->
    <view class="border-gray-300 pt-[112rpx]">
      <view
        class="flex flex-row justify-center items-center relative border-b px-[15rpx] pb-[12rpx]"
      >
        <image 
          class="w-[44rpx] h-[44rpx] absolute left-[15rpx]" 
          src="@/static/images/back.png" 
          @click="goBack"
        />
        <text class="text-[31rpx] font-bold text-black leading-[28rpx]"
          >新的朋友</text
        >
      </view>
    </view>

    <!-- 内容区域 -->
    <view class="flex flex-col w-full flex-1">
      <!-- 加载状态 -->
      <view v-if="loading" class="flex justify-center items-center py-[60rpx]">
        <text class="text-[28rpx] text-gray-500">加载中...</text>
      </view>

      <!-- 好友请求列表 -->
      <template v-else>
        <view v-if="requests.length > 0" class="flex flex-col">
          <view 
            v-for="request in requests" 
            :key="request._id"
            class="flex flex-row items-center bg-white py-[20rpx] px-[30rpx] border-b border-gray-100"
          >
            <!-- 头像 -->
            <image
              class="w-[80rpx] h-[80rpx] rounded-[8rpx]"
              :src="request.fromUserId?.profile?.avatar || '@/static/images/user-avatar.png'"
              mode="aspectFill"
            />
            
            <!-- 用户信息 -->
            <view class="flex flex-col ml-[20rpx] flex-1">
              <text class="text-[32rpx] font-medium text-black mb-[4rpx]">
                {{ request.fromUserId?.profile?.nickname || '未知用户' }}
              </text>
              <text class="text-[24rpx] text-gray-500 mb-[8rpx]">
                {{ request.message || '请求添加您为好友' }}
              </text>
              <text class="text-[20rpx] text-gray-400">
                {{ formatTime(request.createdAt) }}
              </text>
            </view>
            
            <!-- 操作按钮 -->
            <view class="flex flex-row ml-[20rpx]">
              <view 
                v-if="request.status === 'pending'"
                class="flex flex-row"
              >
                <button
                  class="action-button bg-gray-200 text-gray-600 px-[24rpx] py-[12rpx] rounded-[8rpx] text-[24rpx] mr-[16rpx]"
                  @click="handleRequest(request._id, 'rejected')"
                >
                  拒绝
                </button>
                <button
                  class="action-button bg-blue-500 text-white px-[24rpx] py-[12rpx] rounded-[8rpx] text-[24rpx]"
                  @click="handleRequest(request._id, 'accepted')"
                >
                  接受
                </button>
              </view>
              <view v-else-if="request.status === 'accepted'" class="px-[24rpx] py-[12rpx]">
                <text class="text-[24rpx] text-green-500">已接受</text>
              </view>
              <view v-else-if="request.status === 'rejected'" class="px-[24rpx] py-[12rpx]">
                <text class="text-[24rpx] text-red-500">已拒绝</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 空状态 -->
        <view v-else class="flex flex-col items-center justify-center py-[120rpx]">
          <image
            class="w-[200rpx] h-[200rpx] opacity-50"
            src="@/static/images/new-friends.png"
            mode="aspectFit"
          />
          <text class="text-[28rpx] text-gray-500 mt-[20rpx]">暂无好友请求</text>
          <text class="text-[24rpx] text-gray-400 mt-[10rpx]">当有人请求添加您为好友时会显示在这里</text>
        </view>
      </template>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { getFriendRequests, handleFriendRequest } from '@/api/index.js'
import { authStore } from '@/store/auth.js'

// 响应式数据
const loading = ref(true)
const requests = ref([])

// 获取好友请求列表
const fetchFriendRequests = async () => {
  try {
    loading.value = true
    
    console.log('好友请求 - 开始获取请求列表')
    
    const response = await getFriendRequests({
      type: 'received',
      page: 1,
      limit: 50
    })
    
    console.log('好友请求 - 响应:', response)
    
    if (response.code === 200) {
      requests.value = response.data?.requests || []
      console.log('好友请求 - 处理后的数据:', requests.value)
    } else {
      uni.showToast({
        title: response.message || '获取好友请求失败',
        icon: 'none'
      })
    }
  } catch (error) {
    console.error('获取好友请求失败:', error)
    if (error.code === 401) {
      // token过期，跳转登录
      authStore.logout()
    } else {
      uni.showToast({
        title: '获取好友请求失败',
        icon: 'none'
      })
    }
  } finally {
    loading.value = false
  }
}

// 处理好友请求（接受/拒绝）
const handleRequest = async (requestId, action) => {
  try {
    console.log('处理好友请求:', { requestId, action })
    
    // 转换参数：accepted -> accept, rejected -> reject
    const apiAction = action === 'accepted' ? 'accept' : 'reject'
    
    const response = await handleFriendRequest(requestId, {
      action: apiAction,
      message: action === 'accepted' ? '已接受您的好友请求' : '已拒绝您的好友请求'
    })
    
    console.log('处理好友请求响应:', response)
    
    if (response.code === 200) {
      // 更新本地状态
      const requestIndex = requests.value.findIndex(req => req._id === requestId)
      if (requestIndex !== -1) {
        requests.value[requestIndex].status = action
      }
      
      uni.showToast({
        title: action === 'accepted' ? '已接受好友请求' : '已拒绝好友请求',
        icon: 'success'
      })
      
      // 如果接受了好友请求，可以提示用户返回通讯录查看
      if (action === 'accepted') {
        setTimeout(() => {
          uni.showModal({
            title: '提示',
            content: '已成功添加好友，是否返回通讯录查看？',
            success: (res) => {
              if (res.confirm) {
                uni.navigateBack()
              }
            }
          })
        }, 1500)
      }
    } else {
      uni.showToast({
        title: response.message || '操作失败',
        icon: 'none'
      })
    }
  } catch (error) {
    console.error('处理好友请求失败:', error)
    uni.showToast({
      title: '操作失败',
      icon: 'none'
    })
  }
}

// 格式化时间
const formatTime = (timestamp) => {
  if (!timestamp) return ''
  
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now - date
  
  // 小于1分钟
  if (diff < 60000) {
    return '刚刚'
  }
  
  // 小于1小时
  if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}分钟前`
  }
  
  // 小于1天
  if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}小时前`
  }
  
  // 小于7天
  if (diff < 604800000) {
    return `${Math.floor(diff / 86400000)}天前`
  }
  
  // 超过7天显示具体日期
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

// 返回上一页
const goBack = () => {
  uni.navigateBack()
}

// 页面生命周期
onMounted(async () => {
  if (authStore.isLoggedIn) {
    await fetchFriendRequests()
  } else {
    console.warn('好友请求 - 用户未登录，跳转到登录页')
    uni.navigateTo({
      url: '/pages/login/login'
    })
  }
})
</script>

<style scoped lang="scss">
/* 只重置微信小程序的默认button样式 */
button::after {
  border: none;
}

/* 保留我们自定义按钮的样式 */
.action-button {
  border: none;
  outline: none;
}
</style>
