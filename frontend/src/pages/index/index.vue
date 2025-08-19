<template>
  <view class="flex flex-col w-full min-h-[90vh] bg-[#f5f5f5]">
    <!-- 顶部标题栏 -->
    <view class="pt-[106rpx] bg-[#ededed]">
      <image
        class="w-[220rpx] h-[48rpx] mx-auto mb-[22rpx]"
        src="@/static/images/logo.png"
        mode="scaleToFill"
      />
      <view
        class="flex flex-row justify-between items-center relative pb-[20rpx] px-[24rpx] border-b border-[#e0e0e0]"
      >
        <text class="text-[32rpx] font-bold text-black opacity-0"
          >聊天会话</text
        >
        <text class="text-[32rpx] font-bold text-black">聊天会话</text>
        <view class="flex flex-row">
          <image
            class="w-[32rpx] h-[32rpx]"
            src="@/static/images/search.png"
            alt="搜索图标"
            @click="goToSearch"
          />
          <image
            class="w-[36rpx] h-[36rpx] ml-[24rpx]"
            src="@/static/images/add.png"
            alt="添加图标"
            @click="startNewChat"
          />
        </view>
      </view>
    </view>

    <!-- 主内容区 -->
    <view class="flex-1 overflow-y-auto">
      <!-- 置顶会话区域 - 可折叠 -->
      <view
        v-if="pinnedConversations.length > 0"
        class="flex flex-col overflow-hidden transition-all duration-300 ease-in-out"
        :style="{ maxHeight: isCollapsed ? '0' : '500rpx' }"
      >
        <!-- 置顶会话列表 -->
        <view
          v-for="conversation in pinnedConversations"
          :key="conversation._id"
          @click="openChat(conversation)"
          class="flex flex-row justify-between items-center py-[18rpx] px-[28rpx] bg-[#ededed] border-b border-[#e0e0e0]"
        >
          <view class="flex flex-row items-center">
            <view class="relative mr-[12rpx]">
              <image
                class="w-[88rpx] h-[88rpx] rounded-[10rpx]"
                :src="getConversationAvatar(conversation)"
                mode="aspectFill"
              />
              <view
                v-if="isOtherUserVerified(conversation)"
                class="absolute -right-[0rpx] bottom-[66rpx] flex justify-center items-center w-[28rpx] h-[28rpx] bg-[#ffa726] rounded-full"
              >
                <text class="text-[16rpx] text-white leading-[12rpx]">V</text>
              </view>
            </view>
            <view class="flex flex-col">
              <text class="text-[38rpx] text-black leading-[36rpx]">
                {{ getConversationTitle(conversation) }}
              </text>
              <view class="flex flex-row mt-[20rpx]">
                <view
                  v-if="getFirstTag(conversation)"
                  class="flex justify-center items-center px-[4rpx] py-[4rpx] bg-[#e1e1e1] rounded-[6rpx] w-[76rpx] h-[28rpx]"
                >
                  <text class="text-[20rpx] text-black leading-[18rpx]">
                    {{ getFirstTag(conversation) }}
                  </text>
                </view>
                <text
                  class="text-[28rpx] text-[#a5a5a5] leading-[24rpx] ml-[18rpx]"
                >
                  {{ getLastMessageText(conversation) }}
                </text>
              </view>
            </view>
          </view>
          <text class="text-[28rpx] text-[#a5a5a5] leading-[20rpx]">
            {{ formatTime(conversation.lastMessage?.sentAt) }}
          </text>
        </view>
      </view>

      <!-- 操作按钮 - 控制上方内容的折叠 -->
      <view
        v-if="pinnedConversations.length > 0"
        @click="toggleCollapse"
        class="flex flex-row justify-center items-center py-[20rpx] px-[0rpx] bg-[#ededed] border-b border-[#e0e0e0] cursor-pointer"
      >
        <image
          class="w-[32rpx] h-[32rpx] transition-transform duration-300"
          :style="{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0)' }"
          src="@/static/images/arrow.png"
          alt="折叠/展开图标"
        />
        <text class="text-[28rpx] text-black leading-[24rpx] ml-[20rpx]">
          {{ isCollapsed ? "显示置顶会话" : "隐藏置顶会话" }}
        </text>
        <image
          class="w-[32rpx] h-[32rpx] ml-[20rpx]"
          src="@/static/images/more.png"
          alt="更多操作图标"
        />
      </view>

      <!-- 会话列表 - 始终显示在按钮下方 -->
      <view class="flex flex-col">
        <!-- 加载状态 -->
        <view v-if="loading" class="flex justify-center items-center py-[60rpx]">
          <text class="text-[28rpx] text-gray-500">加载中...</text>
        </view>
        
        <!-- 会话列表 -->
        <view
          v-for="(conversation, index) in normalConversations"
          :key="conversation._id"
          @click="openChat(conversation)"
          class="flex flex-row justify-between items-center py-[18rpx] px-[28rpx] bg-white border-b border-[#f0f0f0]"
        >
          <view class="flex flex-row items-center flex-1">
            <view class="relative mr-[12rpx]">
              <image
                class="w-[88rpx] h-[88rpx] rounded-[10rpx]"
                :src="getConversationAvatar(conversation)"
                mode="aspectFill"
              />
              <!-- 认证标识 -->
              <view
                v-if="isOtherUserVerified(conversation)"
                class="absolute -right-[0rpx] bottom-[66rpx] flex justify-center items-center w-[28rpx] h-[28rpx] bg-[#ffa726] rounded-full"
              >
                <text class="text-[16rpx] text-white leading-[12rpx]">V</text>
              </view>
            </view>
            <view class="flex flex-col flex-1">
              <text class="text-[38rpx] text-black leading-[36rpx]">
                {{ getConversationTitle(conversation) }}
              </text>
              <view class="flex flex-row mt-[20rpx] items-center">
                <!-- 用户标签 -->
                <view
                  v-if="getFirstTag(conversation)"
                  class="flex justify-center items-center px-[8rpx] py-[4rpx] bg-[#e1e1e1] rounded-[6rpx] mr-[12rpx]"
                >
                  <text class="text-[20rpx] text-black leading-[18rpx]">
                    {{ getFirstTag(conversation) }}
                  </text>
                </view>
                <!-- 最后一条消息 -->
                <text
                  class="text-[28rpx] text-[#a5a5a5] leading-[24rpx] flex-1"
                  style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"
                >
                  {{ getLastMessageText(conversation) }}
                </text>
              </view>
            </view>
          </view>
          
          <view class="flex flex-col items-end">
            <!-- 时间 -->
            <text class="text-[28rpx] text-[#a5a5a5] leading-[20rpx]">
              {{ formatTime(conversation.lastMessage?.sentAt) }}
            </text>
            <!-- 未读消息数量 -->
            <view
              v-if="conversation.unreadCount > 0"
              class="flex items-center justify-center bg-red-500 rounded-full min-w-[36rpx] h-[36rpx] px-[8rpx] mt-[8rpx]"
            >
              <text class="text-[20rpx] text-white">
                {{ conversation.unreadCount > 99 ? '99+' : conversation.unreadCount }}
              </text>
            </view>
          </view>
        </view>
        
        <!-- 空状态 -->
        <view v-if="!loading && normalConversations.length === 0 && pinnedConversations.length === 0" class="flex flex-col items-center justify-center py-[120rpx]">
          <image
            class="w-[200rpx] h-[200rpx] opacity-50"
            src="@/static/images/logo.png"
            mode="aspectFit"
          />
          <text class="text-[28rpx] text-gray-500 mt-[20rpx]">暂无对话</text>
          <text class="text-[24rpx] text-gray-400 mt-[10rpx]">点击右上角开始新聊天</text>
        </view>
      </view>
    </view>
  </view>
  <Tabbar :page="0" />
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from "vue";
import { onShow } from '@dcloudio/uni-app'
import Tabbar from "@/components/tabbar/index.vue";
import { authStore } from '@/store/auth.js'
import { getConversations } from '@/api/index.js'

// 控制折叠状态 - true表示折叠，false表示展开
const isCollapsed = ref(false);
// 会话列表数据
const conversations = ref([]);
const loading = ref(true);

// 计算属性：置顶会话列表
const pinnedConversations = computed(() => {
  return conversations.value.filter(conversation => conversation.isPinned === true)
});

// 计算属性：普通会话列表
const normalConversations = computed(() => {
  return conversations.value.filter(conversation => conversation.isPinned !== true)
});

// 切换折叠/展开状态
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value;
};



// 打开对话
const openChat = (conversation) => {
  const otherUser = getOtherUser(conversation)
  if (otherUser) {
    uni.navigateTo({
      url: `/pages/chat/index?conversationId=${conversation._id}&friendId=${otherUser._id}&friendName=${encodeURIComponent(otherUser.profile.nickname)}`
    })
  }
}

// 获取对话中的其他用户（非当前用户）
const getOtherUser = (conversation) => {
  if (!conversation.participants || conversation.participants.length < 2) return null
  
  const currentUserId = authStore.user?._id
  return conversation.participants.find(p => 
    p.userId._id !== currentUserId && p.isActive
  )?.userId
}

// 获取对话标题
const getConversationTitle = (conversation) => {
  if (conversation.type === 'private') {
    const otherUser = getOtherUser(conversation)
    return otherUser?.profile.nickname || '未知用户'
  }
  return conversation.title || 'AI助手'
}

// 获取对话头像
const getConversationAvatar = (conversation) => {
  if (conversation.type === 'private') {
    const otherUser = getOtherUser(conversation)
    return otherUser?.profile.avatar || '@/static/images/user-avatar.png'
  }
  return conversation.avatar || '@/static/images/ai-avatar.png'
}

// 获取对方用户是否已认证
const isOtherUserVerified = (conversation) => {
  if (conversation.type === 'private') {
    const otherUser = getOtherUser(conversation)
    return otherUser?.verification?.isVerified || false
  }
  return false
}

// 获取第一个标签
const getFirstTag = (conversation) => {
  if (conversation.type === 'private') {
    const otherUser = getOtherUser(conversation)
    return otherUser?.tags?.[0]?.name || null
  }
  return null
}

// 获取最后一条消息文本
const getLastMessageText = (conversation) => {
  if (!conversation.lastMessage) return '暂无消息'
  
  switch (conversation.lastMessage.type) {
    case 'text':
      return conversation.lastMessage.content || ''
    case 'image':
      return '[图片]'
    case 'business_card':
      return '[名片]'
    case 'system':
      return '[系统消息]'
    default:
      return '新消息'
  }
}

// 格式化时间
const formatTime = (dateString) => {
  if (!dateString) return ''
  
  const date = new Date(dateString)
  const now = new Date()
  const diff = now - date
  
  // 今天
  if (diff < 24 * 60 * 60 * 1000 && now.getDate() === date.getDate()) {
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
  }
  
  // 昨天
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth()) {
    return '昨天'
  }
  
  // 本周
  if (diff < 7 * 24 * 60 * 60 * 1000) {
    const days = ['日', '一', '二', '三', '四', '五', '六']
    return `周${days[date.getDay()]}`
  }
  
  // 更早
  return `${date.getMonth() + 1}/${date.getDate()}`
}

// 获取会话列表
const fetchConversations = async () => {
  try {
    loading.value = true
    
    console.log('📞 主页 - 开始获取会话列表')
    console.log('🔑 主页 - 当前token:', uni.getStorageSync('accessToken') ? '存在' : '不存在')
    console.log('🔗 主页 - 调用API: /api/v1/conversations')
    
    const response = await getConversations({
      page: 1,
      limit: 20,
      showArchived: false
    })
    
    console.log('📥 主页 - 会话列表API响应:', response)
    
    if (response.code === 200) {
      conversations.value = response.data.conversations || []
      console.log('✅ 主页 - 获取到会话数量:', conversations.value.length)
      console.log('📋 主页 - 会话详情:', conversations.value)
    } else {
      console.warn('⚠️ 主页 - API返回非200状态:', response)
    }
  } catch (error) {
    console.error('❌ 主页 - 获取会话列表失败:', error)
    console.error('🔍 主页 - 错误详情:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    })
    
    if (error.code === 401) {
      console.log('🔐 主页 - Token过期，执行登出')
      // token过期，跳转登录
      authStore.logout()
    } else {
      uni.showToast({
        title: '获取会话列表失败',
        icon: 'none'
      })
    }
  } finally {
    loading.value = false
    console.log('🏁 主页 - fetchConversations 执行完成')
  }
}

// 跳转到搜索页面
const goToSearch = () => {
  uni.navigateTo({
    url: '/pages/search/index'
  })
}

// 开始新聊天
const startNewChat = () => {
  uni.navigateTo({
    url: '/pages/search/index'
  })
}

// 初始化数据的通用函数
const initPageData = async () => {
  console.log('🔄 主页 - 开始初始化页面数据')
  
  // 等待 authStore 初始化完成
  await nextTick()
  
  console.log('🔍 主页 - authStore状态检查:', {
    isLoggedIn: authStore.isLoggedIn,
    hasUser: !!authStore.user,
    hasToken: !!authStore.token
  })
  
  // 检查登录状态
  if (!authStore.checkLoginStatus()) {
    console.log('❌ 主页 - 用户未登录，跳转到登录页')
    uni.navigateTo({
      url: '/pages/login/login'
    })
    return
  }
  
  console.log('✅ 主页 - 登录状态验证通过')
  console.log('👤 主页 - 当前用户:', authStore.user?.profile?.nickname || authStore.user?.nickname)
  
  // 获取会话列表
  try {
    console.log('📞 主页 - 开始调用 fetchConversations')
    await fetchConversations()
    console.log('✅ 主页 - fetchConversations 调用完成')
  } catch (error) {
    console.error('❌ 主页 - fetchConversations 调用失败:', error)
  }
}

// 页面加载时检查登录状态
onMounted(async () => {
  console.log('🔄 主页 - onMounted 开始执行')
  await initPageData()
})

// 页面显示时刷新数据
onShow(async () => {
  console.log('🔄 主页 - onShow 开始执行')
  // 只有在已经登录的情况下才刷新数据
  if (authStore.checkLoginStatus()) {
    await initPageData()
  }
})
</script>

<style scoped></style>
