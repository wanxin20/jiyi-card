<template>
  <view class="flex flex-col w-full h-[100vh] bg-[#ededed]">
    <!-- 顶部信息区域 -->
    <view class="flex flex-col pt-[108rpx]">
      <view class="bg-[#ededed]">
        <image
          class="w-[220rpx] h-[48rpx] mx-auto mb-[22rpx]"
          src="@/static/images/logo.png"
          mode="scaleToFill"
        />
        <view class="flex flex-row items-center justify-between px-[20rpx]">
          <view class="flex flex-row">
            <image
              class="w-[42rpx] h-[42rpx] mr-[6rpx]"
              @click="handleBack"
              src="@/static/images/back.png"
              alt="返回按钮"
            />
            <view
              class="flex flex-col justify-center items-center bg-gray-200 rounded-full w-[58rpx] h-[42rpx] py-[12rpx]"
            >
              <text class="text-[24rpx]">10</text>
            </view>
          </view>
          <view class="flex items-center">
            <text class="text-[28rpx] mr-[22rpx] font-bold">{{ friendName }}</text>
            <text class="text-[20rpx]" v-if="friendTag">{{ friendTag }}</text>
          </view>
          <image
            class="w-[54rpx] h-[12rpx]"
            src="@/static/images/chat-more.png"
          />
        </view>
      </view>
      <!-- 功能按钮区域 -->
      <view
        class="flex flex-row justify-around py-[8rpx] px-[20rpx] mt-[30rpx] bg-[#fff]"
      >
        <view
          class="flex flex-col items-center flex-1 py-[8rpx]"
          @click="handleExchange('twitter')"
        >
          <image
            class="w-[64rpx] h-[64rpx]"
            src="@/static/images/twitter.png"
            alt="推特图标"
          />
          <text class="mt-[6rpx] text-[20rpx]">互换推特</text>
        </view>
        <view
          class="flex flex-col items-center flex-1 py-[8rpx]"
          @click="handleExchange('phone')"
        >
          <image
            class="w-[64rpx] h-[64rpx]"
            src="@/static/images/phone.png"
            alt="电话图标"
          />
          <text class="mt-[6rpx] text-[20rpx]">互换电话</text>
        </view>
        <view
          class="flex flex-col items-center flex-1 py-[8rpx]"
          @click="handleExchange('linkedin')"
        >
          <image
            class="w-[64rpx] h-[64rpx]"
            src="@/static/images/linkedin.png"
            alt="领英图标"
          />
          <text class="mt-[6rpx] text-[20rpx]">互换领英</text>
        </view>
        <view
          class="flex flex-col items-center flex-1 py-[8rpx]"
          @click="handleExchange('wechat')"
        >
          <image
            class="w-[64rpx] h-[64rpx]"
            src="@/static/images/wechat.png"
            alt="微信图标"
          />
          <text class="mt-[6rpx] text-[20rpx]">互换微信</text>
        </view>
      </view>
    </view>

    <!-- 聊天内容区域 -->
    <view
      class="flex flex-col pt-[60rpx] pb-[100rpx] px-[28rpx] flex-1 overflow-y-auto"
      ref="chatContainer"
    >
      <!-- 加载状态 -->
      <view v-if="loading" class="flex justify-center items-center py-[60rpx]">
        <text class="text-[28rpx] text-gray-500">加载中...</text>
      </view>
      
      <!-- 空状态 -->
      <view v-else-if="messages.length === 0" class="flex flex-col items-center justify-center py-[120rpx]">
        <text class="text-[28rpx] text-gray-500">暂无消息</text>
        <text class="text-[24rpx] text-gray-400 mt-[10rpx]">开始你们的对话吧</text>
      </view>
      
      <!-- 动态渲染所有消息，包括AI代理会话 -->
      <view v-else v-for="(msg, index) in messages" :key="msg._id || index" class="mb-[36rpx]">
        <!-- 图片消息 -->
        <template v-if="msg.type === 'image'">
          <view class="flex flex-row" v-if="!msg.isMe">
            <image
              class="w-[70rpx] h-[70rpx] rounded-[10rpx] mr-[14rpx]"
              src="@/static/images/profile-other.png"
              alt="对方头像"
            />
            <image
              class="w-[492rpx] h-[290rpx] rounded-[10rpx]"
              :src="msg.content"
              :alt="`图片消息${index}`"
            />
          </view>
          <view class="flex flex-row justify-end" v-else>
            <image
              class="w-[492rpx] h-[290rpx] rounded-[10rpx]"
              :src="msg.content"
              :alt="`图片消息${index}`"
            />
            <image
              class="w-[70rpx] h-[70rpx] rounded-[10rpx] ml-[14rpx]"
              src="@/static/images/profile-me.png"
              alt="我的头像"
            />
          </view>
        </template>

        <!-- 文本消息 -->
        <template v-if="msg.type === 'text'">
          <view class="flex flex-row" v-if="!msg.isMe">
            <image
              class="w-[70rpx] h-[70rpx] rounded-[10rpx] mr-[14rpx]"
              src="@/static/images/profile-other.png"
              alt="对方头像"
            />
            <view
              class="flex flex-col justify-center items-center bg-white rounded-[10rpx] max-w-[70%] py-[24rpx] px-[20rpx]"
            >
              <text class="text-[28rpx] text-black">{{ msg.content }}</text>
            </view>
          </view>
          <view class="flex flex-row justify-end" v-else>
            <view
              class="flex flex-col justify-center items-center bg-orange-400 rounded-[10rpx] max-w-[70%] py-[24rpx] px-[20rpx]"
            >
              <text class="text-[28rpx] text-black">{{ msg.content }}</text>
            </view>
            <image
              class="w-[70rpx] h-[70rpx] rounded-[10rpx] ml-[14rpx]"
              src="@/static/images/profile-me.png"
              alt="我的头像"
            />
          </view>
        </template>

        <!-- 请求交换消息 -->
        <template v-if="msg.type === 'request'">
          <view class="flex flex-row" v-if="msg.isMe">
            <image
              class="w-[70rpx] h-[70rpx] rounded-[10rpx] mr-[14rpx]"
              src="@/static/images/profile-other.png"
              alt="对方头像"
            />
            <view
              class="flex flex-col justify-center items-center rounded-[10rpx] w-[70%]"
            >
              <view
                class="flex flex-col self-center bg-white rounded-[10rpx] py-[24rpx] px-[72rpx] w-full"
              >
                <text
                  class="self-center text-[28rpx] font-bold text-black mb-[18rpx]"
                  >互换{{ getTypeName(msg.content) }}请求</text
                >
                <view class="flex flex-row justify-between">
                  <view
                    class="flex flex-col justify-center items-center bg-gray-300 rounded-[10rpx] w-[70rpx] h-[32rpx] py-[8rpx]"
                    @click="handleRequest('accept', index)"
                  >
                    <text class="text-[24rpx]">同意</text>
                  </view>
                  <view
                    class="flex flex-col justify-center items-center bg-gray-300 rounded-[10rpx] w-[70rpx] h-[32rpx] py-[8rpx]"
                    @click="handleRequest('reject', index)"
                  >
                    <text class="text-[24rpx]">拒绝</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </template>

        <!-- AI代理会话消息 -->
        <template v-if="msg.type === 'ai_session'">
          <view class="flex flex-col mb-[36rpx] w-[502rpx] mx-auto">
            <view
              class="flex flex-col self-center bg-gray-100 rounded-[10rpx] py-[20rpx] px-[20rpx] w-full"
              @click="toggleAIChat"
            >
              <view class="flex flex-col items-center bg-[#F5F5F5]">
                <text class="text-[#737373] text-[28rpx]"
                  >以下为AI代理会话</text
                >
                <!-- AI代理会话内容 -->
                <view
                  v-if="showAIChat"
                  class="flex flex-col rounded-[10rpx] py-[20rpx] px-[20rpx] mt-[10rpx] w-full"
                >
                  <!-- 动态渲染AI会话消息 -->
                  <view
                    v-for="(aiMsg, aiIndex) in msg.messages"
                    :key="aiIndex"
                    class="mb-[20rpx]"
                  >
                    <view class="flex flex-row justify-end" v-if="aiMsg.isMe">
                      <view
                        class="flex flex-col justify-center items-center bg-[#FFA726] rounded-[10rpx] max-w-[70%] py-[16rpx] px-[20rpx]"
                      >
                        <text class="text-[20rpx] text-black">{{
                          aiMsg.content
                        }}</text>
                      </view>
                    </view>
                    <view class="flex flex-row" v-else>
                      <view
                        class="flex flex-col justify-center items-center bg-[#fff] rounded-[10rpx] max-w-[70%] py-[16rpx] px-[20rpx]"
                      >
                        <text class="text-[20rpx] text-black">{{
                          aiMsg.content
                        }}</text>
                      </view>
                    </view>
                  </view>

                  <!-- AI总结 -->
                  <view
                    class="flex flex-col bg-gray-50 rounded-[10rpx] p-[20rpx] mt-[20rpx]"
                  >
                    <text class="text-[20rpx] mb-[10rpx] font-bold"
                      >AI总结</text
                    >
                    <text class="text-[20rpx] mb-[10rpx]"
                      >职业：互联网公司市场部经理，6年经验，擅长用户增长与品牌推广。</text
                    >
                    <text class="text-[20rpx] mb-[10rpx]"
                      >兴趣：旅行、美食、AI在营销中的应用。</text
                    >
                    <text class="text-[20rpx] mb-[10rpx]"
                      >潜在价值：与产品设计/运营高度相关，有合作潜力。</text
                    >
                    <text class="text-[20rpx]"
                      >建议：匹配度88%，值得继续交流。</text
                    >
                  </view>
                </view>
                <view
                  class="flex flex-row justify-center items-center mt-[40rpx]"
                >
                  <text class="text-[24rpx] text-[#000000]"
                    >{{ showAIChat ? "收起" : "展开" }}AI代理会话</text
                  >
                  <image
                    class="w-[24rpx] h-[24rpx] ml-[16rpx] transition-transform duration-300"
                    :style="{
                      transform: showAIChat ? 'rotate(180deg)' : 'rotate(0deg)',
                    }"
                    src="@/static/images/unfold.png"
                    alt="展开/收起图标"
                  />
                </view>
              </view>
            </view>
          </view>
        </template>
      </view>
    </view>

    <!-- 底部输入区域 -->
    <view
      class="flex flex-row items-center bg-gray-100 py-[16rpx] px-[16rpx] fixed w-full bottom-0"
    >
      <image
        class="shrink-0 w-[56rpx] h-[56rpx] rounded-full"
        src="@/static/images/attach.png"
        alt="附加功能图标"
      />
      <input
        class="flex-1 bg-white rounded-[6rpx] h-[76rpx] ml-[28rpx] px-[20rpx]"
        v-model="messageInput"
        placeholder="输入消息..."
        @keyup.enter="sendMessage"
        @input="handleInput"
      />
      <image
        class="shrink-0 w-[56rpx] h-[56rpx] ml-[16rpx]"
        src="@/static/images/send.png"
        @click="sendMessage"
        alt="发送图标"
      />
      <image
        v-show="!showSendButton"
        class="shrink-0 w-[56rpx] h-[56rpx] ml-[22rpx]"
        src="@/static/images/more-icon.png"
        alt="更多功能图标"
      />
      <!-- 发送按钮 绿色 -->
      <view
        v-show="showSendButton"
        @click="sendMessage"
        class="w-[106rpx] h-[56rpx] ml-[30rpx] bg-[#00C853] rounded-[16rpx] text-center leading-[56rpx]"
      >
        <text class="text-[28rpx] text-white">发送</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, nextTick, onMounted, onUnmounted } from "vue";
import { getMessages, sendMessage as sendMessageAPI, getConversations, createConversation } from '@/api/index.js'
import { authStore } from '@/store/auth.js'
import { websocketInstance as socketStore } from '@/utils/websocket.js'

let showSendButton = ref(false);
const showAIChat = ref(false);
const messageInput = ref("");
const chatContainer = ref(null);

// 页面参数
const conversationId = ref('')
const friendId = ref('')
const friendName = ref('')
const friendTag = ref('')

// 消息列表和加载状态
const messages = ref([]);
const loading = ref(true);
const currentUserId = ref('');

// 获取URL参数
const getUrlParams = () => {
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  const params = currentPage.options
  
  conversationId.value = params.conversationId || ''
  friendId.value = params.friendId || ''
  friendName.value = decodeURIComponent(params.friendName || '未知联系人')
  
  // 设置当前用户ID
  currentUserId.value = authStore.user?._id || ''
  
  console.log('获取到的参数:', { 
    conversationId: conversationId.value, 
    friendId: friendId.value, 
    friendName: friendName.value,
    currentUserId: currentUserId.value 
  })
}

// 验证会话权限
const validateConversationAccess = async () => {
  if (!conversationId.value) return false
  
  try {
    // 通过获取会话列表来验证当前用户是否有权限访问该会话
    const conversationsResponse = await getConversations({
      page: 1,
      limit: 100
    })
    
    if (conversationsResponse.code === 200) {
      const targetConversation = conversationsResponse.data.conversations.find(
        conv => conv._id === conversationId.value
      )
      
      if (targetConversation) {
        console.log('找到目标会话，有权限访问:', targetConversation)
        return true
      } else {
        console.log('在用户会话列表中未找到目标会话，无权限访问')
        return false
      }
    }
  } catch (error) {
    console.error('验证会话权限失败:', error)
    return false
  }
  
  return false
}

// 获取好友信息（包括标签）
const fetchFriendInfo = async () => {
  if (!friendId.value) return
  
  try {
    // 这里可以调用获取好友详细信息的API
    // 暂时先从URL参数或全局存储中获取
    // 如果需要可以添加 getFriendDetail API 调用
  } catch (error) {
    console.error('获取好友信息失败:', error)
  }
}

// 创建或获取会话
const createOrGetConversation = async () => {
  console.log('尝试创建或获取会话，好友ID:', friendId.value)
  
  try {
    // 首先尝试通过好友ID创建私人会话
    const createResponse = await createConversation({
      type: 'private',
      participantIds: [friendId.value]
    })
    
    console.log('创建会话响应:', createResponse)
    
    if (createResponse.code === 200) {
      conversationId.value = createResponse.data._id
      console.log('创建或获取会话成功:', conversationId.value)
      return true
    }
  } catch (error) {
    console.error('创建会话失败:', error)
    // 如果创建失败，可能是会话已存在，尝试从会话列表中查找
    try {
      const conversationsResponse = await getConversations({
        page: 1,
        limit: 100
      })
      
      if (conversationsResponse.code === 200) {
        // 查找与当前好友的私人会话
        const existingConversation = conversationsResponse.data.conversations.find(conv => {
          if (conv.type !== 'private') return false
          return conv.participants.some(p => 
            p.userId._id === friendId.value && p.isActive
          )
        })
        
        if (existingConversation) {
          conversationId.value = existingConversation._id
          console.log('找到已存在的会话:', conversationId.value)
          return true
        }
      }
    } catch (searchError) {
      console.error('查找会话失败:', searchError)
    }
  }
  
  return false
}

// 获取对话消息列表
const fetchMessages = async () => {
  // 只有在没有conversationId的情况下才尝试创建会话
  if (!conversationId.value && friendId.value) {
    console.log('没有conversationId，尝试创建新会话')
    const success = await createOrGetConversation()
    if (!success) {
      console.error('无法创建或获取会话')
      loading.value = false
      uni.showToast({
        title: '无法获取会话信息',
        icon: 'none'
      })
      return
    }
  } else if (conversationId.value) {
    console.log('使用已有的conversationId:', conversationId.value)
  }
  
  if (!conversationId.value) {
    console.error('conversationId 仍然不存在')
    loading.value = false
    return
  }
  
  // 在请求消息之前，先验证会话权限
  if (conversationId.value) {
    const hasAccess = await validateConversationAccess()
    if (!hasAccess) {
      console.error('验证失败：当前用户无权访问此会话')
      loading.value = false
      uni.showToast({
        title: '无权访问此会话',
        icon: 'none'
      })
      setTimeout(() => {
        uni.navigateBack()
      }, 2000)
      return
    }
  }
  
  try {
    loading.value = true
    
    console.log('权限验证通过，即将请求消息，conversationId:', conversationId.value)
    console.log('请求参数:', {
      page: 1,
      limit: 50,
      sort: 'sentAt'
    })
    
    const response = await getMessages(conversationId.value, {
      page: 1,
      limit: 50,
      sort: 'sentAt'
    })
    
    if (response.code === 200) {
      // 转换消息格式
      messages.value = response.data.messages.map(msg => ({
        _id: msg._id,
        type: msg.content?.type || 'text',
        content: msg.content?.type === 'text' ? msg.content.text : (msg.content?.fileUrl || msg.content),
        isMe: msg.senderId._id === currentUserId.value,
        sentAt: msg.sentAt,
        status: msg.status,
        // 保留原始消息数据以备后用
        originalMessage: msg
      }))
      
      console.log('🔍 转换后的消息数据:', messages.value)
      
      // 滚动到底部
      nextTick(() => {
        scrollToBottom()
      })
    }
  } catch (error) {
    console.error('获取消息列表失败:', error)
    
    if (error.code === 400) {
      console.log('400错误 - 会话权限问题，conversationId:', conversationId.value)
      
      // 如果是从URL获取的conversationId导致的400错误，说明该会话确实有权限问题
      // 不应该尝试创建新会话，而是提示用户
      uni.showToast({
        title: '无权访问此会话',
        icon: 'none'
      })
      
      // 可以考虑跳转回首页或通讯录
      setTimeout(() => {
        uni.navigateBack()
      }, 2000)
    } else {
      uni.showToast({
        title: '获取消息失败',
        icon: 'none'
      })
    }
  } finally {
    loading.value = false
  }
}

// 处理输入框变化，控制发送按钮显示
const handleInput = () => {
  showSendButton.value = messageInput.value.trim() !== "";
};

// 返回上一页
const handleBack = () => {
  uni.navigateBack({
    delta: 1,
  });
};

// 展开/收起AI代理会话
const toggleAIChat = () => {
  showAIChat.value = !showAIChat.value;
  // 切换后保持滚动到底部
  nextTick(() => {
    scrollToBottom();
  });
};

// 发送消息
const sendMessage = async () => {
  const content = messageInput.value.trim()
  if (!content || !conversationId.value) return
  
  try {
    // 生成临时ID
    const tempId = 'temp_' + Date.now()
    
    // 先添加本地消息显示
    const tempMessage = {
      _id: tempId,
      type: "text",
      content: content,
      isMe: true,
      sentAt: new Date().toISOString(),
      status: 'sending'
    }
    messages.value.push(tempMessage)
    
    // 清空输入框
    messageInput.value = "";
    // 隐藏发送按钮
    showSendButton.value = false;
    // 滚动到底部
    scrollToBottom();
    
    // 优先通过Socket发送消息（实时性更好）
    console.log('🔍 发送消息前的连接状态检查:', {
      socketConnected: socketStore.connected,
      fallbackMode: socketStore.fallbackMode,
      socketExists: !!socketStore.socket,
      connectionStatus: socketStore.getConnectionStatus()
    })
    
    if (socketStore.connected) {
      console.log('✅ 通过Socket发送消息')
      const sendResult = socketStore.sendMessage(conversationId.value, {
        type: 'text',
        content: {
          text: content
        },
        tempId: tempId
      })
      console.log('📤 Socket发送结果:', sendResult)
    } else {
      console.log('❌ Socket未连接，使用HTTP API发送消息')
      console.log('📊 Socket详细状态:', socketStore.diagnose())
      // 如果Socket未连接，回退到HTTP API
      const response = await sendMessageAPI(conversationId.value, {
        type: 'text',
        content: {
          text: content
        }
      })
      
      if (response.code === 200 || response.code === 201) {
        // 更新临时消息为正式消息
        const index = messages.value.findIndex(msg => msg._id === tempId)
        if (index !== -1) {
          messages.value[index] = {
            _id: response.data._id,
            type: response.data.content?.type || 'text',
            content: response.data.content?.type === 'text' 
              ? response.data.content.text 
              : response.data.content,
            isMe: true,
            sentAt: response.data.sentAt,
            status: 'sent',
            originalMessage: response.data
          }
        }
      }
    }
  } catch (error) {
    console.error('发送消息失败:', error)
    uni.showToast({
      title: '发送失败',
      icon: 'none'
    })
    
    // 移除失败的临时消息
    const index = messages.value.findIndex(msg => msg._id.startsWith('temp_'))
    if (index !== -1) {
      messages.value.splice(index, 1)
    }
  }
};

// 处理交换请求
const handleExchange = async (type) => {
  try {
    // 发送交换请求到服务器
    const response = await sendMessageAPI(conversationId.value, {
      type: 'business_card',
      content: {
        businessCard: {
          userId: currentUserId.value,
          exchangeType: type,
          action: 'request'
        }
      }
    })
    
    if (response.code === 200 || response.code === 201) {
      // 添加交换请求消息到消息列表
      messages.value.push({
        _id: response.data._id,
        type: "request",
        content: type,
        isMe: true,
        sentAt: response.data.sentAt,
        originalMessage: response.data
      });
      
      uni.showToast({
        title: `发起了${getTypeName(type)}交换请求`,
        icon: "none",
      });
      
      // 滚动到底部
      scrollToBottom();
    }
  } catch (error) {
    console.error('发送交换请求失败:', error)
    uni.showToast({
      title: '发送请求失败',
      icon: 'none'
    })
  }
};

// 处理请求的同意/拒绝
const handleRequest = (action, index) => {
  const msgType = messages.value[index].content;
  const actionText = action === "accept" ? "同意了" : "拒绝了";

  uni.showToast({
    title: `${actionText}${getTypeName(msgType)}交换请求`,
    icon: "none",
  });

  // 将请求消息替换为处理结果
  messages.value.splice(index, 1, {
    type: "text",
    content: `${actionText}${getTypeName(msgType)}交换请求`,
    isMe: true,
  });

  scrollToBottom();
};

// 获取类型名称
const getTypeName = (type) => {
  const map = {
    twitter: "推特",
    phone: "电话",
    linkedin: "领英",
    wechat: "微信",
  };
  return map[type] || type;
};

// 滚动到聊天底部
const scrollToBottom = () => {
  nextTick(() => {
    if (chatContainer.value) {
      chatContainer.value.scrollTop = chatContainer.value.scrollHeight;
    }
  });
};

// Socket连接状态
const socketConnected = ref(false)

// Socket事件处理函数
const onSocketConnected = () => {
  console.log('Socket连接成功，加入会话')
  socketConnected.value = true
  joinConversation()
}

const onSocketDisconnected = () => {
  console.log('Socket连接断开')
  socketConnected.value = false
  
  // 延迟3秒后尝试重连（避免频繁重连）
  setTimeout(() => {
    if (!socketStore.connected && !socketStore.fallbackMode) {
      console.log('🔄 检测到连接断开，尝试重新连接')
      socketStore.init()
    }
  }, 3000)
}

const joinConversation = () => {
  console.log('🏠 尝试加入会话房间:', {
    conversationId: conversationId.value,
    socketConnected: socketStore.connected,
    socketExists: !!socketStore.socket
  })
  
  if (conversationId.value && socketStore.connected) {
    console.log('✅ 加入会话房间:', conversationId.value)
    const joinResult = socketStore.joinConversation(conversationId.value)
    console.log('🏠 加入房间结果:', joinResult)
  } else {
    console.log('❌ 无法加入会话房间，原因:', {
      noConversationId: !conversationId.value,
      socketNotConnected: !socketStore.connected
    })
  }
}

const onNewMessage = (data) => {
  console.log('收到WebSocket新消息事件:', data)
  
  if (data.message && data.message.conversationId === conversationId.value) {
    console.log('消息属于当前会话，处理消息:', data.message)
    
    // 检查是否是自己发送的消息，避免重复显示
    const messageId = data.message.id || data.message._id
    const senderId = data.message.senderId || data.message.senderInfo?.id
    const isMyMessage = senderId === currentUserId.value || senderId?.toString() === currentUserId.value
    
    console.log('消息发送者检查:', {
      senderId,
      currentUserId: currentUserId.value,
      isMyMessage
    })
    
    // 检查消息是否已存在（避免重复添加）
    const existingMessage = messages.value.find(msg => 
      (msg._id === messageId) || 
      (msg._id && msg._id.toString() === messageId?.toString())
    )
    
    if (existingMessage) {
      console.log('消息已存在，跳过添加:', messageId)
      return
    }
    
    // 添加新消息到列表
    const newMessage = {
      _id: messageId,
      type: data.message.content?.type || 'text',
      content: data.message.content?.type === 'text' 
        ? data.message.content.text 
        : (data.message.content?.fileUrl || data.message.content),
      isMe: isMyMessage,
      sentAt: data.message.sentAt,
      status: 'received',
      originalMessage: data.message
    }
    
    console.log('添加新消息到列表:', newMessage)
    messages.value.push(newMessage)
    
    // 滚动到底部
    nextTick(() => {
      scrollToBottom()
    })
    
    // 如果不是自己发送的消息，标记已读
    if (!isMyMessage) {
      socketStore.markMessagesRead(conversationId.value, [messageId])
    }
  } else {
    console.log('消息不属于当前会话或格式错误:', {
      messageConversationId: data.message?.conversationId,
      currentConversationId: conversationId.value,
      data
    })
  }
}

const onMessageSent = (data) => {
  console.log('消息发送成功确认:', data)
  
  // 更新临时消息为正式消息
  if (data.tempId) {
    const index = messages.value.findIndex(msg => msg._id === data.tempId)
    if (index !== -1) {
      messages.value[index]._id = data.messageId
      messages.value[index].sentAt = data.sentAt
      messages.value[index].status = 'sent'
      console.log('临时消息更新为正式消息:', messages.value[index])
    } else {
      console.warn('未找到对应的临时消息:', data.tempId)
    }
  }
}

const onMessageFailed = (data) => {
  console.log('消息发送失败:', data)
  
  uni.showToast({
    title: '消息发送失败',
    icon: 'none'
  })
  
  // 移除失败的临时消息
  const index = messages.value.findIndex(msg => msg._id === data.tempId)
  if (index !== -1) {
    messages.value.splice(index, 1)
  }
}

const onUserTyping = (data) => {
  if (data.conversationId === conversationId.value) {
    console.log('对方正在输入:', data)
    // 这里可以显示输入指示器
  }
}

// 页面初始化
onMounted(async () => {
  // 获取URL参数
  getUrlParams()
  
  // 检查登录状态
  if (!authStore.isLoggedIn) {
    uni.showToast({
      title: '请先登录',
      icon: 'none'
    })
    uni.navigateTo({
      url: '/pages/login/login'
    })
    return
  }
  
  // 检查必要参数
  if (!friendId.value) {
    uni.showToast({
      title: '缺少好友信息',
      icon: 'none'
    })
    uni.navigateBack()
    return
  }
  
  // 检查Socket连接状态，如果未连接则尝试连接
  if (authStore.isLoggedIn) {
    if (!socketStore.isConnected() && !socketStore.connecting) {
      console.log('🔗 Socket未连接，尝试建立连接')
      try {
        await socketStore.init()
      } catch (error) {
        console.error('Socket初始化失败，尝试强制重置:', error)
        // 如果初始化失败，强制重置后再次尝试
        socketStore.forceResetInitialization()
        setTimeout(() => {
          socketStore.init()
        }, 1000)
      }
    } else if (socketStore.isConnected()) {
      console.log('✅ Socket已连接，无需重新连接')
    } else if (socketStore.connecting) {
      console.log('⏳ Socket正在连接中，等待连接完成')
    }
  }
  
  // 监听Socket事件
  uni.$on('socket_connected', onSocketConnected)
  uni.$on('socket_disconnected', onSocketDisconnected)
  uni.$on('new_message', onNewMessage)
  uni.$on('message_sent', onMessageSent)
  uni.$on('message_failed', onMessageFailed)
  uni.$on('user_typing', onUserTyping)
  
  // 获取好友信息
  await fetchFriendInfo()
  
  // 获取消息列表（如果没有conversationId，函数内部会尝试创建）
  await fetchMessages()
  
  // 检查Socket连接状态并加入会话
  console.log('📱 页面加载完成，检查Socket状态:', {
    connected: socketStore.connected,
    fallbackMode: socketStore.fallbackMode,
    socket: !!socketStore.socket,
    instanceId: socketStore.instanceId
  })
  
  // 如果Socket初始化锁被锁定，强制重置
  const status = socketStore.getConnectionStatus()
  if (status.initializationLock && !socketStore.connected) {
    console.warn('⚠️ 检测到初始化锁被锁定且未连接，强制重置')
    socketStore.forceResetInitialization()
    setTimeout(() => {
      socketStore.init()
    }, 500)
  }
  
  if (socketStore.connected) {
    console.log('✅ Socket已连接，加入会话')
    joinConversation()
  } else {
    console.log('⚠️ Socket未连接，等待连接建立...')
    // 监听连接建立事件
    uni.$on('socket_connected', () => {
      console.log('🎉 收到Socket连接事件，现在加入会话')
      joinConversation()
    })
  }
})

// 页面卸载时清理
onUnmounted(() => {
  // 离开会话房间
  if (conversationId.value) {
    socketStore.leaveConversation(conversationId.value)
  }
  
  // 移除事件监听
  uni.$off('socket_connected', onSocketConnected)
  uni.$off('socket_disconnected', onSocketDisconnected)
  uni.$off('new_message', onNewMessage)
  uni.$off('message_sent', onMessageSent)
  uni.$off('message_failed', onMessageFailed)
  uni.$off('user_typing', onUserTyping)
})

// 初始加载时滚动到底部
// scrollToBottom(); // 移除这行，因为fetchMessages中已经处理了滚动
</script>

<style scoped lang="scss">
.sticky {
  position: sticky;
  bottom: 0;
}
.transition-transform {
  transition-property: transform;
}
.duration-300 {
  transition-duration: 300ms;
}
</style>
