<template>
  <view
    class="flex flex-col w-full h-[100vh] bg-gray-200 overflow-y-auto overflow-x-hidden"
  >
    <!-- 个人信息区域 -->
    <view class="flex flex-col w-full">
      <view class="flex flex-col w-full">
        <!-- 基本信息卡片 -->
        <view class="flex flex-col bg-white py-[179rpx] px-[46rpx] pb-[23rpx]">
          <view class="flex flex-row justify-between w-full">
            <!-- 左侧信息 -->
            <view class="flex flex-row">
              <image
                class="w-[121rpx] h-[121rpx] rounded-[10rpx]"
                :src="userInfo.profile.avatar || '@/static/images/user-avatar.png'"
                mode="aspectFill"
              />
              <view class="flex flex-col ml-[33rpx] mt-[8rpx]">
                <view class="flex flex-row w-full">
                  <text
                    class="text-[38rpx] font-medium text-black leading-[28rpx]"
                    >{{ userInfo.profile.nickname || '未设置昵称' }}</text
                  >
                  <view
                    v-if="userInfo.verification.isVerified"
                    class="flex flex-col justify-start shrink-0 bg-green-200 rounded-[6rpx] h-[29rpx] py-[4rpx] ml-[29rpx]"
                  >
                    <text
                      class="text-[19rpx] text-green-800 leading-[18rpx] ml-[8rpx] mr-[4rpx]"
                      >已认证</text
                    >
                  </view>
                  <view
                    v-else
                    class="flex flex-col justify-start shrink-0 bg-gray-200 rounded-[6rpx] h-[29rpx] py-[4rpx] ml-[29rpx]"
                  >
                    <text
                      class="text-[19rpx] text-gray-600 leading-[18rpx] ml-[8rpx] mr-[4rpx]"
                      >未认证</text
                    >
                  </view>
                </view>
                <text
                  class="mt-[32rpx] self-start text-[19rpx] font-medium text-black leading-[17rpx]"
                  >ID: {{ userInfo.id.substring(userInfo.id.length - 8) || '加载中...' }}</text
                  >
              </view>
            </view>

            <!-- 右侧信息 -->
            <view
              class="flex flex-col items-end mt-[8rpx] mr-[19rpx] mb-[4rpx]"
            >
              <view class="flex flex-row items-center">
                <image
                  class="w-[29rpx] h-[29rpx] mr-[15rpx]"
                  src="@/static/images/search.png"
                  @click="goToSearch"
                />
                <image
                  class="w-[29rpx] h-[29rpx]"
                  src="@/static/images/edit.png"
                  @click="editProfile"
                />
              </view>
              <text
                class="mt-[34rpx] text-[19rpx] font-medium text-gray-500 leading-[18rpx]"
                >{{ userInfo.profile.location?.province || '' }} {{ userInfo.profile.location?.city || '' }}</text
              >
            </view>
          </view>

          <text
            class="mt-[10rpx] self-start text-[19rpx] font-medium text-black leading-[18rpx]"
            >{{ userInfo.profile.bio || '这个人很懒，什么都没留下...' }}</text
          >

          <!-- 用户标签 -->
          <view class="mt-[10rpx] flex flex-row flex-wrap">
            <view
              v-for="(tag, index) in userInfo.tags"
              :key="index"
              class="flex flex-col justify-start bg-gray-200 rounded-[6rpx] py-[8rpx] mr-[10rpx] mb-[10rpx]"
            >
              <text
                class="text-[19rpx] font-medium text-black ml-[8rpx] mr-[4rpx]"
                :style="{ color: tag.color || '#333' }"
                >{{ tag.name }}</text
              >
            </view>
            <view
              v-if="!userInfo.tags || userInfo.tags.length === 0"
              class="flex flex-col justify-start bg-gray-200 rounded-[6rpx] py-[8rpx]"
            >
              <text
                class="text-[19rpx] font-medium text-gray-500 ml-[8rpx] mr-[4rpx]"
                >暂无标签</text
              >
            </view>
          </view>
        </view>

        <!-- 我的名片区域 -->
        <view class="flex flex-col bg-white py-[29rpx] px-[46rpx]">
          <view class="flex flex-row w-full">
            <text class="text-[31rpx] font-medium text-black leading-[29rpx]"
              >我的名片</text
            >
            <image
              @click="goUrl('/pages/design/index')"
              class="w-[29rpx] h-[29rpx] ml-[6rpx]"
              src="@/static/images/edit.png"
            />
          </view>
          <image
            class="self-start w-[525rpx] h-[310rpx] mt-[21rpx]"
            src="@/static/images/business-card.png"
          />
        </view>

        <!-- 设置选项列表 -->
        <view
          class="flex flex-row justify-between items-center bg-white border-b border-gray-200 py-[31rpx] px-[46rpx]"
        >
          <view class="flex flex-row items-center">
            <image
              class="shrink-0 w-[38rpx] h-[38rpx]"
              src="@/static/images/ai-knowledge.png"
            />
            <text
              class="ml-[6rpx] text-[31rpx] font-medium text-black leading-[29rpx]"
              >AI知识库</text
            >
          </view>
          <image
            class="w-[31rpx] h-[31rpx] mr-[23rpx]"
            src="@/static/images/arrow-right.png"
          />
        </view>

        <view
          class="flex flex-row justify-between bg-white border-b border-gray-200 py-[31rpx] px-[46rpx]"
        >
          <view class="flex flex-row items-center">
            <image
              class="shrink-0 w-[35rpx] h-[35rpx]"
              src="@/static/images/real-name-auth.png"
            />
            <text
              class="ml-[9rpx] text-[31rpx] font-medium text-black leading-[29rpx]"
              >实名认证</text
            >
          </view>
          <image
            class="w-[31rpx] h-[31rpx] mr-[23rpx]"
            src="@/static/images/arrow-right.png"
          />
        </view>

        <view
          class="flex flex-row justify-between items-center bg-white border-b border-gray-200 py-[31rpx] px-[46rpx]"
        >
          <view class="flex flex-row items-center">
            <image
              class="shrink-0 w-[35rpx] h-[35rpx]"
              src="@/static/images/preset-questions.png"
            />
            <text
              class="ml-[9rpx] text-[31rpx] font-medium text-black leading-[28rpx]"
              >预设问题</text
            >
          </view>
          <image
            class="w-[31rpx] h-[31rpx] mr-[23rpx]"
            src="@/static/images/arrow-right.png"
          />
        </view>
      </view>

      <!-- 设置选项 -->
      <view
        class="flex flex-row justify-between items-center bg-white py-[31rpx] px-[46rpx] border-b border-gray-200"
      >
        <view class="flex flex-row items-center">
          <image
            class="shrink-0 w-[37rpx] h-[37rpx]"
            src="@/static/images/bg-settings.png"
          />
          <text
            class="ml-[8rpx] text-[31rpx] font-medium text-black leading-[28rpx]"
            >背景设置</text
          >
        </view>
        <image
          class="w-[31rpx] h-[31rpx] mr-[23rpx]"
          src="@/static/images/arrow-right.png"
        />
      </view>

      <!-- 退出登录按钮 -->
      <view
        @click="handleLogout"
        class="flex flex-row justify-center items-center bg-white py-[31rpx] px-[46rpx] mt-[20rpx]"
      >
        <text
          class="text-[31rpx] font-medium text-red-500 leading-[28rpx]"
          >退出登录</text
        >
      </view>
    </view>
    <Tabbar :page="2" />
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import Tabbar from "@/components/tabbar/index.vue"
import { authStore } from '@/store/auth.js'
import { getCurrentUser, getUserProfile } from '@/api/index.js'

// 响应式数据
const userInfo = ref({
  profile: {
    nickname: '加载中...',
    avatar: '',
    bio: '',
    age: 0,
    location: {
      province: '',
      city: ''
    }
  },
  tags: [],
  verification: {
    isVerified: false
  },
  businessCard: {
    company: '',
    position: '',
    phone: '',
    email: ''
  },
  openId: '',
  id: ''
})

const loading = ref(true)

// 页面跳转
const goUrl = (url) => {
  uni.navigateTo({ url })
}

// 获取用户信息
const fetchUserInfo = async () => {
  try {
    loading.value = true
    
    // 从store获取基本信息
    if (authStore.user) {
      userInfo.value = { ...userInfo.value, ...authStore.user }
    }
    
    // 获取完整的用户信息
    const response = await getCurrentUser()
    if (response.code === 200) {
      userInfo.value = response.data
      
      // 更新store中的用户信息
      authStore.updateUser(response.data)
    }
  } catch (error) {
    console.error('获取用户信息失败:', error)
    
    // 如果token过期，跳转到登录页
    if (error.code === 401) {
      authStore.logout()
    } else {
      uni.showToast({
        title: '获取用户信息失败',
        icon: 'none'
      })
    }
  } finally {
    loading.value = false
  }
}

// 编辑个人信息
const editProfile = () => {
  uni.navigateTo({
    url: '/pages/profile/edit'
  })
}

// 退出登录
const handleLogout = () => {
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

// 页面加载时获取用户信息
onMounted(() => {
  fetchUserInfo()
})
</script>

<style scoped lang="scss"></style>