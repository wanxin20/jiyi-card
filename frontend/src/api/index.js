import { request } from "@/utils/request.js"

// 辅助函数：构建带查询参数的URL（兼容微信小程序）
const buildUrlWithParams = (url, params) => {
  if (!params || Object.keys(params).length === 0) {
    return url
  }
  
  const queryParts = []
  Object.keys(params).forEach(key => {
    const value = params[key]
    // 允许数字0，但不允许null、undefined或空字符串
    if (value !== null && value !== undefined && value !== '') {
      queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    }
  })
  
  return queryParts.length > 0 ? `${url}?${queryParts.join('&')}` : url
}

// ================================
// 认证相关 API
// ================================

// 微信小程序登录
export const login = (data) => request({
  url: `/api/v1/auth/login`,
  method: "POST",
  data
})

// 刷新Token
export const refreshToken = (data) => request({
  url: `/api/v1/auth/refresh`,
  method: "POST",
  data
})

// 退出登录
export const logout = (data) => request({
  url: `/api/v1/auth/logout`,
  method: "POST",
  data
})

// 验证Token
export const verifyToken = () => request({
  url: `/api/v1/auth/verify`,
  method: "GET"
})

// 获取当前用户信息
export const getCurrentUser = () => request({
  url: `/api/v1/auth/me`,
  method: "GET"
})

// ================================
// 用户管理 API
// ================================

// 获取用户资料
export const getUserProfile = () => request({
  url: `/api/v1/users/profile`,
  method: "GET"
})

// 更新用户资料
export const updateUserProfile = (data) => request({
  url: `/api/v1/users/profile`,
  method: "PUT",
  data
})

// 更新名片信息
export const updateBusinessCard = (data) => request({
  url: `/api/v1/users/business-card`,
  method: "PUT",
  data
})

// 提交实名认证
export const submitVerification = (data) => request({
  url: `/api/v1/users/verification`,
  method: "POST",
  data
})

// 获取用户设置
export const getUserSettings = () => request({
  url: `/api/v1/users/settings`,
  method: "GET"
})

// 检查用户名是否可用
export const checkNickname = (nickname) => request({
  url: buildUrlWithParams(`/api/v1/users/check-nickname`, { nickname }),
  method: "GET"
})

// 设置初始用户名（新用户专用）
export const setInitialNickname = (data) => request({
  url: `/api/v1/users/set-initial-nickname`,
  method: "POST",
  data
})

// 更新隐私设置
export const updatePrivacySettings = (data) => request({
  url: `/api/v1/users/settings/privacy`,
  method: "PUT",
  data
})

// 更新AI设置
export const updateAISettings = (data) => request({
  url: `/api/v1/users/settings/ai`,
  method: "PUT",
  data
})

// 设置预设问题
export const setPresetQuestions = (data) => request({
  url: `/api/v1/users/preset-questions`,
  method: "PUT",
  data
})

// 获取用户统计信息
export const getUserStats = () => request({
  url: `/api/v1/users/stats`,
  method: "GET"
})

// 搜索用户
export const searchUsers = (params) => request({
  url: buildUrlWithParams(`/api/v1/users/search`, params),
  method: "GET"
})

// 获取用户公开资料
export const getPublicProfile = (userId) => request({
  url: `/api/v1/users/${userId}`,
  method: "GET"
})

// 删除账户
export const deleteAccount = () => request({
  url: `/api/v1/users/account`,
  method: "DELETE"
})

// ================================
// 好友管理 API
// ================================

// 搜索用户（好友模块）
export const searchFriends = (params) => request({
  url: buildUrlWithParams(`/api/v1/friends/search`, params),
  method: "GET"
})

// 获取好友请求列表
export const getFriendRequests = (params) => request({
  url: buildUrlWithParams(`/api/v1/friends/requests`, params),
  method: "GET"
})

// 发送好友请求
export const sendFriendRequest = (data) => request({
  url: `/api/v1/friends/requests`,
  method: "POST",
  data
})

// 处理好友请求
export const handleFriendRequest = (requestId, data) => request({
  url: `/api/v1/friends/requests/${requestId}`,
  method: "PATCH",
  data
})

// 获取好友列表
export const getFriends = (params) => request({
  url: buildUrlWithParams(`/api/v1/friends`, params),
  method: "GET"
})

// 更新好友备注
export const updateFriendRemark = (friendId, data) => request({
  url: `/api/v1/friends/${friendId}/remark`,
  method: "PATCH",
  data
})

// 删除好友
export const deleteFriend = (friendId) => request({
  url: `/api/v1/friends/${friendId}`,
  method: "DELETE"
})

// ================================
// 聊天消息 API
// ================================

// 获取会话列表
export const getConversations = (params) => request({
  url: buildUrlWithParams(`/api/v1/conversations`, params),
  method: "GET"
})

// 创建会话
export const createConversation = (data) => request({
  url: `/api/v1/conversations`,
  method: "POST",
  data
})

// 获取聊天记录
export const getMessages = (conversationId, params) => request({
  url: buildUrlWithParams(`/api/v1/conversations/${conversationId}/messages`, params),
  method: "GET"
})

// 发送消息
export const sendMessage = (conversationId, data) => request({
  url: `/api/v1/conversations/${conversationId}/messages`,
  method: "POST",
  data
})

// 标记消息已读
export const markMessageRead = (conversationId, data) => request({
  url: `/api/v1/conversations/${conversationId}/read`,
  method: "PUT",
  data
})

// 置顶/取消置顶会话
export const pinConversation = (conversationId, data) => request({
  url: `/api/v1/conversations/${conversationId}/pin`,
  method: "PUT",
  data
})

// 隐藏会话
export const hideConversation = (conversationId) => request({
  url: `/api/v1/conversations/${conversationId}/hide`,
  method: "PUT"
})

// ================================
// AI 智能助手 API
// ================================

// 创建知识库
export const createKnowledgeBase = (data) => request({
  url: `/api/v1/ai/knowledge-base`,
  method: "POST",
  data
})

// 更新知识库
export const updateKnowledgeBase = (knowledgeBaseId, data) => request({
  url: `/api/v1/ai/knowledge-base/${knowledgeBaseId}`,
  method: "PUT",
  data
})

// 获取知识库
export const getKnowledgeBase = () => request({
  url: `/api/v1/ai/knowledge-base`,
  method: "GET"
})

// AI 代理聊天
export const aiChat = (data) => request({
  url: `/api/v1/ai/chat`,
  method: "POST",
  data
})

// ================================
// 文件上传 API
// ================================

// 上传图片
export const uploadImage = (file, type) => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  
  return request({
    url: `/api/v1/upload/image`,
    method: "POST",
    data: formData
  })
}

// ================================
// 标签系统 API
// ================================

// 获取热门标签
export const getPopularTags = (params) => request({
  url: buildUrlWithParams(`/api/v1/tags/popular`, params),
  method: "GET"
})

// 获取系统标签
export const getSystemTags = (params) => request({
  url: buildUrlWithParams(`/api/v1/tags/system`, params),
  method: "GET"
})

// 搜索标签
export const searchTags = (params) => request({
  url: buildUrlWithParams(`/api/v1/tags/search`, params),
  method: "GET"
})

// 获取推荐标签
export const getRecommendedTags = (params) => request({
  url: buildUrlWithParams(`/api/v1/tags/recommended`, params),
  method: "GET"
})

// 获取标签分类统计
export const getTagCategoryStats = () => request({
  url: `/api/v1/tags/stats`,
  method: "GET"
})

// 获取用户的自定义标签
export const getUserTags = () => request({
  url: `/api/v1/tags/my`,
  method: "GET"
})

// 获取用户标签（个人资料相关）
export const getUserProfileTags = () => request({
  url: `/api/v1/users/profile/tags`,
  method: "GET"
})

// 更新用户标签（个人资料相关）
export const updateUserProfileTags = (data) => request({
  url: `/api/v1/users/profile/tags`,
  method: "PUT",
  data
})

// 创建自定义标签
export const createTag = (data) => request({
  url: `/api/v1/tags`,
  method: "POST",
  data
})

// 获取标签详情
export const getTagDetail = (tagId) => request({
  url: `/api/v1/tags/${tagId}`,
  method: "GET"
})

// 更新自定义标签
export const updateTag = (tagId, data) => request({
  url: `/api/v1/tags/${tagId}`,
  method: "PUT",
  data
})

// 删除自定义标签
export const deleteTag = (tagId) => request({
  url: `/api/v1/tags/${tagId}`,
  method: "DELETE"
})

// ================================
// 通知系统 API
// ================================

// 获取通知列表
export const getNotifications = (params) => request({
  url: buildUrlWithParams(`/api/v1/notifications`, params),
  method: "GET"
})

// 标记通知已读
export const markNotificationRead = (notificationId) => request({
  url: `/api/v1/notifications/${notificationId}/read`,
  method: "PUT"
})

// 批量标记通知已读
export const markMultipleNotificationsRead = (data) => request({
  url: `/api/v1/notifications/read`,
  method: "PATCH",
  data
})

// 清空所有通知
export const clearAllNotifications = () => request({
  url: `/api/v1/notifications/clear`,
  method: "DELETE"
})

// 获取未读通知数量
export const getUnreadNotificationCount = () => request({
  url: `/api/v1/notifications/unread/count`,
  method: "GET"
})

// ==========================================================
// 系统相关 API
// ==========================================================

// 获取系统健康状态
export const getSystemHealth = () => request({
  url: `/health`,
  method: "GET"
})

// 获取应用配置
export const getAppConfig = () => request({
  url: `/api/v1/system/config`,
  method: "GET"
})

// 反馈和举报
export const submitFeedback = (data) => request({
  url: `/api/v1/system/feedback`,
  method: "POST",
  data
})

export const reportContent = (data) => request({
  url: `/api/v1/system/report`,
  method: "POST",
  data
})

// ==========================================================
// 数据统计相关 API  
// ==========================================================

// 获取用户数据统计
export const getUserAnalytics = () => request({
  url: `/api/v1/analytics/user`,
  method: "GET"
})

// 获取聊天统计
export const getChatAnalytics = (params) => request({
  url: buildUrlWithParams(`/api/v1/analytics/chat`, params),
  method: "GET"
})

// 获取好友统计
export const getFriendAnalytics = () => request({
  url: `/api/v1/analytics/friend`,
  method: "GET"
})

// ==========================================================
// 实时通信相关 API
// ==========================================================

// 获取在线好友列表
export const getOnlineFriends = () => request({
  url: `/api/v1/friends/online`,
  method: "GET"
})

// 获取用户在线状态
export const getUserOnlineStatus = (userId) => request({
  url: `/api/v1/users/${userId}/status`,
  method: "GET"
})

// 更新用户在线状态
export const updateUserOnlineStatus = (status) => request({
  url: `/api/v1/users/status`,
  method: "PUT",
  data: { status }
})