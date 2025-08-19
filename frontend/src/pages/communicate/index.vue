<template>
  <view class="flex flex-col w-full h-[100vh] bg-gray-100">
    <!-- 顶部导航栏 -->
    <view class="border-gray-300 pt-[112rpx]">
      <image
        class="w-[220rpx] h-[48rpx] mx-auto mb-[22rpx]"
        src="@/static/images/logo.png"
        mode="scaleToFill"
      />
      <view
        class="flex flex-row justify-center items-center relative border-b px-[15rpx] pb-[12rpx]"
      >
        <text class="text-[31rpx] font-bold text-black leading-[28rpx]"
          >通讯录</text
        >
        <view class="flex flex-row absolute right-[15rpx] bottom-[6rpx]">
          <image 
            class="w-[33rpx] h-[33rpx]" 
            src="@/static/images/search.png" 
            @click="goToSearch"
          />
          <image
            class="w-[37rpx] h-[37rpx] ml-[25rpx]"
            src="@/static/images/add.png"
            @click="addFriend"
          />
        </view>
      </view>
    </view>

    <!-- 内容区域 -->
    <view class="flex flex-col w-full">
      <!-- 新的朋友 -->
      <view 
        class="flex flex-row items-center bg-white py-[17rpx] px-[19rpx] border-b border-gray-100"
        @click="goToFriendRequests"
      >
        <image
          class="w-[87rpx] h-[87rpx] rounded-[10rpx]"
          src="@/static/images/new-friends.png"
        />
        <text
          class="text-[38rpx] font-medium text-black leading-[36rpx] ml-[21rpx]"
          >新的朋友</text
        >
        <view
          v-if="friendRequests > 0"
          class="flex items-center justify-center bg-red-500 rounded-full w-[40rpx] h-[40rpx] ml-auto"
        >
          <text class="text-[24rpx] text-white">{{ friendRequests }}</text>
        </view>
      </view>

      <!-- 加载状态 -->
      <view v-if="loading" class="flex justify-center items-center py-[60rpx]">
        <text class="text-[28rpx] text-gray-500">加载中...</text>
      </view>

      <!-- 好友列表 -->
      <template v-else>
        <view class="relative">
          <!-- 好友列表主体 -->
          <view class="pb-[100rpx]">
            <!-- 直接显示好友列表，不分组 -->
            <view 
              v-for="friend in sortedFriends" 
              :key="friend._id"
              class="flex flex-row items-center bg-white py-[20rpx] px-[30rpx] border-b border-gray-100"
              @click="openChat(friend)"
            >
              <image
                class="w-[80rpx] h-[80rpx] rounded-[8rpx]"
                :src="friend.profile?.avatar || '@/static/images/user-avatar.png'"
                mode="aspectFill"
              />
              <view class="flex flex-col ml-[20rpx] flex-1">
                <text class="text-[32rpx] font-medium text-black mb-[4rpx]">
                  {{ friend.remark?.nickname || friend.profile?.nickname || '未知用户' }}
                </text>
                <text class="text-[24rpx] text-gray-500">
                  {{ friend.profile?.bio || '暂无个性签名' }}
                </text>
              </view>
            </view>
          </view>

          <!-- 右侧字母导航 -->
          <view class="fixed right-[10rpx] top-[300rpx] z-10">
            <view class="flex flex-col items-center bg-white rounded-[15rpx] px-[8rpx] py-[10rpx] shadow-sm">
              <view 
                v-for="letter in alphabet" 
                :key="letter"
                class="flex items-center justify-center w-[28rpx] h-[24rpx] mb-[2rpx]"
                @click="scrollToLetter(letter)"
              >
                <text class="text-[18rpx] text-gray-600 font-medium">{{ letter }}</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 空状态 -->
        <view v-if="friends.length === 0" class="flex flex-col items-center justify-center py-[120rpx]">
          <image
            class="w-[200rpx] h-[200rpx] opacity-50"
            src="@/static/images/user-avatar.png"
            mode="aspectFit"
          />
          <text class="text-[28rpx] text-gray-500 mt-[20rpx]">暂无好友</text>
          <text class="text-[24rpx] text-gray-400 mt-[10rpx]">点击右上角添加好友</text>
        </view>
      </template>
    </view>
    <Tabbar :page="1" />
  </view>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import Tabbar from "@/components/tabbar/index.vue"
import { getFriends, getFriendRequests } from '@/api/index.js'
import { authStore } from '@/store/auth.js'

// 响应式数据
const loading = ref(true)
const friends = ref([])
const friendRequests = ref(0)

// 字母表
const alphabet = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '#']

// 计算属性：按拼音首字母排序的好友列表
const sortedFriends = computed(() => {
  return friends.value.sort((a, b) => {
    const nameA = a.remark?.nickname || a.profile?.nickname || ''
    const nameB = b.remark?.nickname || b.profile?.nickname || ''
    return nameA.localeCompare(nameB, 'zh-CN')
  })
})

// 获取名字的首字母
const getFirstLetter = (name) => {
  if (!name) return '#'
  const firstChar = name.charAt(0).toUpperCase()
  return /[A-Z]/.test(firstChar) ? firstChar : '#'
}

// 滚动到指定字母
const scrollToLetter = (letter) => {
  // 这里可以实现滚动到指定字母的逻辑
  console.log('滚动到字母:', letter)
}

// 获取好友列表
const fetchFriends = async () => {
  try {
    loading.value = true
    
    console.log('通讯录 - 开始获取好友列表')
    console.log('通讯录 - 当前token:', uni.getStorageSync('accessToken') ? '存在' : '不存在')
    
    const response = await getFriends({
      page: 1,
      limit: 100
    })
    
    console.log('通讯录 - 好友列表响应:', response)
    
    if (response.code === 200) {
      // 检查数据结构并处理
      if (response.data && Array.isArray(response.data.friends)) {
        // 后端返回的数据结构是 { friends: [...], pagination: {...} }
        friends.value = response.data.friends.map(friendship => {
          // 获取好友信息
          const friend = friendship.friendId || friendship.friend
          return {
            _id: friendship._id,
            profile: friend.profile,
            businessCard: friend.businessCard,
            remark: friendship.remark,
            chatSettings: friendship.chatSettings,
            cardExchange: friendship.cardExchange,
            unreadCount: friendship.chatSettings?.unreadCount || 0
          }
        })
        console.log('通讯录 - 处理后的好友数据:', friends.value)
      } else if (response.data && Array.isArray(response.data.friendships)) {
        friends.value = response.data.friendships.map(friendship => {
          // 获取好友信息（非当前用户的那一方）
          const friend = friendship.friend
          return {
            ...friend,
            remark: friendship.remark,
            unreadCount: friendship.chatSettings?.unreadCount || 0
          }
        })
      } else if (response.data && Array.isArray(response.data)) {
        // 如果直接返回的是好友数组
        friends.value = response.data.map(friend => ({
          ...friend,
          unreadCount: 0
        }))
      } else {
        console.warn('好友数据格式不符合预期:', response.data)
        friends.value = []
      }
    } else {
      // 如果获取失败，使用模拟数据进行测试
      friends.value = [
        {
          _id: '1',
          profile: {
            nickname: '朴彩英',
            avatar: '@/static/images/user-avatar.png',
            bio: '娱乐'
          }
        },
        {
          _id: '2', 
          profile: {
            nickname: '梅西',
            avatar: '@/static/images/user-avatar.png',
            bio: '体育'
          }
        }
      ]
    }
  } catch (error) {
    console.error('获取好友列表失败:', error)
    if (error.code === 401) {
      // token过期，跳转登录
      authStore.logout()
    } else {
      uni.showToast({
        title: '获取好友列表失败',
        icon: 'none'
      })
    }
  } finally {
    loading.value = false
  }
}

// 获取好友请求数量
const fetchFriendRequests = async () => {
  try {
    const response = await getFriendRequests({
      status: 'pending',
      page: 1,
      limit: 1
    })
    
    if (response.code === 200) {
      friendRequests.value = response.data.pagination.total || 0
    }
  } catch (error) {
    console.error('获取好友请求失败:', error)
  }
}

// 打开聊天页面
const openChat = (friend) => {
  // 确保获取正确的好友ID和昵称
  const friendUserId = friend.friendId?._id || friend.profile?._id || friend._id
  const nickname = friend.remark?.nickname || friend.profile?.nickname || friend.friendId?.profile?.nickname || '未知用户'
  
  console.log('打开聊天 - 好友数据:', friend)
  console.log('打开聊天 - friendUserId:', friendUserId, 'nickname:', nickname)
  
  if (!friendUserId) {
    uni.showToast({
      title: '无法获取好友信息',
      icon: 'none'
    })
    return
  }
  
  uni.navigateTo({
    url: `/pages/chat/index?friendId=${friendUserId}&friendName=${encodeURIComponent(nickname)}`
  })
}

// 跳转到搜索页面
const goToSearch = () => {
  uni.navigateTo({
    url: '/pages/search/index'
  })
}

// 添加好友
const addFriend = () => {
  uni.navigateTo({
    url: '/pages/search/index'
  })
}

// 跳转到好友请求页面
const goToFriendRequests = () => {
  uni.navigateTo({
    url: '/pages/friend-requests/index'
  })
}

// 页面生命周期
onMounted(async () => {
  // 等待 authStore 初始化完成
  await nextTick()
  
  console.log('通讯录 - 当前用户:', authStore.user)
  console.log('通讯录 - 登录状态:', authStore.isLoggedIn)
  
  if (authStore.isLoggedIn) {
    await fetchFriends()
    await fetchFriendRequests()
  } else {
    console.warn('通讯录 - 用户未登录，跳转到登录页')
    uni.navigateTo({
      url: '/pages/login/login'
    })
  }
})

onShow(async () => {
  // 等待 authStore 初始化完成
  await nextTick()
  
  if (authStore.isLoggedIn) {
    await fetchFriends()
    await fetchFriendRequests()
  }
})
</script>

<style scoped lang="scss"></style>
