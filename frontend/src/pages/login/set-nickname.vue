<template>
  <view class="flex flex-col min-h-screen bg-gray-50">
    <!-- 顶部Logo -->
    <view class="flex flex-col items-center pt-[120rpx] pb-[80rpx]">
      <image
        class="w-[280rpx] h-[60rpx] mb-[40rpx]"
        src="@/static/images/logo.png"
        mode="scaleToFill"
      />
      <text class="text-[32rpx] font-semibold text-gray-800 mb-[16rpx]">欢迎加入记忆Card</text>
      <text class="text-[24rpx] text-gray-600">为自己取一个独特的用户名吧</text>
    </view>

    <!-- 输入表单 -->
    <view class="flex-1 px-[40rpx]">
      <!-- 用户名输入框 -->
      <view class="mb-[40rpx]">
        <text class="block text-[26rpx] text-gray-700 mb-[20rpx]">用户名</text>
        <view class="relative">
          <input
            v-model="nickname"
            type="text"
            placeholder="请输入2-20个字符的用户名"
            class="w-full px-[30rpx] py-[24rpx] border-2 rounded-[16rpx] text-[28rpx]"
            :class="[
              nicknameFocus ? 'border-orange-400' : 'border-gray-200',
              nicknameStatus === 'error' ? 'border-red-400' : '',
              nicknameStatus === 'success' ? 'border-green-400' : ''
            ]"
            @input="handleInput"
            @blur="handleBlur"
            @focus="handleFocus"
            maxlength="20"
          />
          <!-- 状态图标 -->
          <view class="absolute right-[20rpx] top-[50%] transform -translate-y-[50%]">
            <view
              v-if="checking"
              class="w-[32rpx] h-[32rpx] border-2 border-orange-400 border-t-transparent rounded-full animate-spin"
            ></view>
            <view
              v-else-if="nicknameStatus === 'success'"
              class="w-[32rpx] h-[32rpx] bg-green-500 rounded-full flex items-center justify-center"
            >
              <text class="text-white text-[20rpx]">✓</text>
            </view>
            <view
              v-else-if="nicknameStatus === 'error'"
              class="w-[32rpx] h-[32rpx] bg-red-500 rounded-full flex items-center justify-center"
            >
              <text class="text-white text-[20rpx]">✗</text>
            </view>
          </view>
        </view>
        
        <!-- 提示信息 -->
        <view class="mt-[16rpx] min-h-[48rpx]">
          <text
            v-if="nicknameMessage"
            class="text-[22rpx]"
            :class="[
              nicknameStatus === 'error' ? 'text-red-500' : '',
              nicknameStatus === 'success' ? 'text-green-500' : 'text-gray-500'
            ]"
          >
            {{ nicknameMessage }}
          </text>
          <text v-else class="text-[22rpx] text-gray-500">
            用户名长度为2-20个字符，支持中文、英文、数字
          </text>
        </view>
      </view>

      <!-- 确认按钮 -->
      <button
        @click="handleSubmit"
        :disabled="!canSubmit || submitting"
        class="w-full py-[28rpx] rounded-[16rpx] text-[30rpx] font-semibold transition-all"
        :class="[
          canSubmit && !submitting 
            ? 'bg-orange-400 text-white' 
            : 'bg-gray-200 text-gray-400'
        ]"
      >
        <text v-if="submitting">设置中...</text>
        <text v-else>确认设置</text>
      </button>

      <!-- 说明文字 -->
      <view class="mt-[40rpx] px-[20rpx]">
        <text class="text-[22rpx] text-gray-500 leading-[32rpx]">
          • 用户名设置后可以在个人资料中修改
        </text>
        <text class="block text-[22rpx] text-gray-500 leading-[32rpx] mt-[8rpx]">
          • 请选择一个容易记住的用户名，这将是您的唯一标识
        </text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { checkNickname, setInitialNickname } from '@/api/index.js'
import { authStore } from '@/store/auth.js'

// 响应式数据
const nickname = ref('')
const nicknameFocus = ref(false)
const nicknameStatus = ref('') // '', 'success', 'error'
const nicknameMessage = ref('')
const checking = ref(false)
const submitting = ref(false)

// 防抖计时器
let checkTimer = null

// 计算属性
const canSubmit = computed(() => {
  return nickname.value.trim().length >= 2 && 
         nickname.value.trim().length <= 20 && 
         nicknameStatus.value === 'success' &&
         !checking.value
})

// 处理输入
const handleInput = async (e) => {
  const value = e.detail.value.trim()
  nickname.value = value
  
  // 清除之前的检查状态
  nicknameStatus.value = ''
  nicknameMessage.value = ''
  
  // 清除之前的定时器
  if (checkTimer) {
    clearTimeout(checkTimer)
  }
  
  // 基础验证
  if (!value) {
    nicknameMessage.value = '请输入用户名'
    return
  }
  
  if (value.length < 2) {
    nicknameMessage.value = '用户名至少需要2个字符'
    return
  }
  
  if (value.length > 20) {
    nicknameMessage.value = '用户名不能超过20个字符'
    return
  }
  
  // 防抖检查用户名可用性
  checkTimer = setTimeout(async () => {
    await checkNicknameAvailability(value)
  }, 500)
}

// 检查用户名可用性
const checkNicknameAvailability = async (nicknameToCheck) => {
  if (!nicknameToCheck || checking.value) return
  
  try {
    checking.value = true
    const response = await checkNickname(nicknameToCheck)
    
    if (response.code === 200) {
      if (response.data.isAvailable) {
        nicknameStatus.value = 'success'
        nicknameMessage.value = '用户名可用'
      } else {
        nicknameStatus.value = 'error'
        nicknameMessage.value = '该用户名已被占用，请换一个试试'
      }
    }
  } catch (error) {
    console.error('检查用户名失败:', error)
    nicknameStatus.value = 'error'
    nicknameMessage.value = '检查用户名时出错，请重试'
  } finally {
    checking.value = false
  }
}

// 处理焦点
const handleFocus = () => {
  nicknameFocus.value = true
}

const handleBlur = () => {
  nicknameFocus.value = false
}

// 提交设置
const handleSubmit = async () => {
  if (!canSubmit.value || submitting.value) return
  
  try {
    submitting.value = true
    
    // 最后一次检查用户名可用性
    const checkResponse = await checkNickname(nickname.value.trim())
    if (checkResponse.code !== 200 || !checkResponse.data.isAvailable) {
      uni.showToast({
        title: '用户名已被占用',
        icon: 'none'
      })
      nicknameStatus.value = 'error'
      nicknameMessage.value = '该用户名已被占用，请换一个试试'
      return
    }
    
    // 设置用户名
    const response = await setInitialNickname({
      nickname: nickname.value.trim()
    })
    
    if (response.code === 200) {
      // 更新本地用户信息
      authStore.updateUser(response.data.user)
      
      uni.showToast({
        title: '用户名设置成功',
        icon: 'success'
      })
      
      // 延迟跳转到首页
      setTimeout(() => {
        uni.redirectTo({
          url: '/pages/index/index'
        })
      }, 1500)
    }
  } catch (error) {
    console.error('设置用户名失败:', error)
    
    let message = '设置失败，请重试'
    if (error.code === 400) {
      message = error.message || '用户名格式错误'
    }
    
    uni.showToast({
      title: message,
      icon: 'none'
    })
  } finally {
    submitting.value = false
  }
}

// 页面初始化
uni.onLoad(() => {
  // 检查是否已登录
  if (!authStore.checkLoginStatus()) {
    uni.redirectTo({
      url: '/pages/login/login'
    })
    return
  }
})
</script>

<style scoped>
.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
