<template>
  <view class="search-container">
    <!-- 搜索框 -->
    <view class="search-header">
      <view class="search-box">
        <text class="search-icon">🔍</text>
        <input
          v-model="searchKeyword"
          class="search-input"
          placeholder="搜索用户昵称或标签"
          confirm-type="search"
          @confirm="handleSearch"
          @input="onSearchInput"
        />
        <view v-if="searchKeyword" class="clear-btn" @click="clearSearch">
          <text class="clear-icon">✕</text>
        </view>
      </view>
      <text class="cancel-btn" @click="goBack">取消</text>
    </view>

    <!-- 搜索历史 -->
    <view v-if="!searchKeyword && searchHistory.length > 0" class="search-history">
      <view class="history-header">
        <text class="history-title">搜索历史</text>
        <text class="clear-history" @click="clearHistory">清空</text>
      </view>
      <view class="history-tags">
        <view
          v-for="(item, index) in searchHistory"
          :key="index"
          class="history-tag"
          @click="searchFromHistory(item)"
        >
          {{ item }}
        </view>
      </view>
    </view>

    <!-- 热门搜索 -->
    <view v-if="!searchKeyword && hotSearches.length > 0" class="hot-search">
      <view class="hot-header">
        <text class="hot-title">热门搜索</text>
      </view>
      <view class="hot-tags">
        <view
          v-for="(item, index) in hotSearches"
          :key="index"
          class="hot-tag"
          @click="searchFromHistory(item)"
        >
          {{ item }}
        </view>
      </view>
    </view>

    <!-- 搜索结果 -->
    <view v-if="searchKeyword" class="search-results">
      <!-- 加载状态 -->
      <view v-if="loading" class="loading">
        <text>搜索中...</text>
      </view>

      <!-- 空状态 -->
      <view v-else-if="searchResults.length === 0 && !loading && hasSearched" class="empty-state">
        <text class="empty-icon">🔍</text>
        <text class="empty-text">未找到相关用户</text>
        <text class="empty-tip">试试其他关键词</text>
      </view>

      <!-- 搜索结果列表 -->
      <view v-else class="results-list">
        <view
          v-for="user in searchResults"
          :key="user._id"
          class="user-item"
          @click="viewUserProfile(user)"
        >
          <image
            class="user-avatar"
            :src="user.profile.avatar || '@/static/images/default-avatar.png'"
            mode="aspectFill"
          />
          <view class="user-info">
            <view class="user-main">
              <text class="user-nickname">{{ user.profile.nickname }}</text>
                          <view v-if="user.verification?.isVerified" class="verified-badge">
              <text class="verified-icon">✓</text>
            </view>
            </view>
            <text v-if="user.profile.bio" class="user-bio">{{ user.profile.bio }}</text>
            <view v-if="user.tags && user.tags.length > 0" class="user-tags">
              <view
                v-for="tag in user.tags.slice(0, 3)"
                :key="tag._id"
                class="user-tag"
                :style="{ backgroundColor: tag.color + '20', color: tag.color }"
              >
                {{ tag.name }}
              </view>
            </view>
            <view class="user-meta">
              <text v-if="user.profile.location?.city" class="user-location">
                {{ user.profile.location.city }}
              </text>
              <text v-if="user.profile.age" class="user-age">
                {{ user.profile.age }}岁
              </text>
            </view>
          </view>
          
          <!-- 添加好友按钮 -->
          <view class="action-btn">
            <button
              v-if="!user.isSelf"
              class="add-friend-btn"
              :class="{ 'added': user.friendStatus === 'friend' }"
              :disabled="user.friendStatus === 'pending' || user.friendStatus === 'friend'"
              @click.stop="addFriend(user)"
            >
              {{
                user.friendStatus === 'friend' ? '已是好友' :
                user.friendStatus === 'pending' ? '已发送' :
                '加好友'
              }}
            </button>
            <view v-else class="self-tag">自己</view>
          </view>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="hasMore && searchResults.length > 0" class="load-more">
        <text v-if="loadingMore">加载中...</text>
        <text v-else @click="loadMore">加载更多</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, onMounted, nextTick } from 'vue'
import { authStore } from '@/store/auth.js'
import { searchUsers, sendFriendRequest } from '@/api/index.js'

// 响应式数据
const searchKeyword = ref('')
const searchResults = ref([])
const searchHistory = ref([])
const hotSearches = ref(['设计师', '程序员', '摄影', '旅行', '美食'])
const loading = ref(false)
const loadingMore = ref(false)
const hasSearched = ref(false)
const hasMore = ref(false)
const currentPage = ref(1)

// 搜索参数
const searchParams = reactive({
  keyword: '',
  page: 1,
  limit: 20
})

// 返回上一页
const goBack = () => {
  uni.navigateBack()
}

// 清除搜索
const clearSearch = () => {
  searchKeyword.value = ''
  searchResults.value = []
  hasSearched.value = false
  hasMore.value = false
  currentPage.value = 1
}

// 输入处理
const onSearchInput = () => {
  // 可以在这里添加实时搜索逻辑
}

// 执行搜索
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) return
  
  // 保存搜索历史
  saveSearchHistory(searchKeyword.value.trim())
  
  // 重置搜索状态
  searchResults.value = []
  currentPage.value = 1
  hasMore.value = false
  
  await performSearch()
}

// 执行搜索请求
const performSearch = async () => {
  try {
    loading.value = true
    hasSearched.value = true
    
    const params = {
      keyword: searchKeyword.value.trim(),
      page: currentPage.value,
      limit: searchParams.limit
    }
    
    const response = await searchUsers(params)
    
    if (response.code === 200) {
      const users = response.data.users || []
      
      // 处理搜索结果，添加好友状态和自己标识
      const processedUsers = users.map(user => ({
        ...user,
        isSelf: user._id === authStore.user?._id,
        friendStatus: getFriendStatus(user._id) // 'none', 'pending', 'friend'
      }))
      
      if (currentPage.value === 1) {
        searchResults.value = processedUsers
      } else {
        searchResults.value.push(...processedUsers)
      }
      
      hasMore.value = response.data.hasMore || false
    }
  } catch (error) {
    console.error('搜索失败:', error)
    uni.showToast({
      title: '搜索失败，请重试',
      icon: 'none'
    })
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

// 从历史记录搜索
const searchFromHistory = (keyword) => {
  searchKeyword.value = keyword
  handleSearch()
}

// 保存搜索历史
const saveSearchHistory = (keyword) => {
  const history = uni.getStorageSync('searchHistory') || []
  const filteredHistory = history.filter(item => item !== keyword)
  filteredHistory.unshift(keyword)
  const newHistory = filteredHistory.slice(0, 10) // 只保留最近10条
  
  uni.setStorageSync('searchHistory', newHistory)
  searchHistory.value = newHistory
}

// 清空搜索历史
const clearHistory = () => {
  uni.removeStorageSync('searchHistory')
  searchHistory.value = []
}

// 获取好友状态
const getFriendStatus = (userId) => {
  // 这里可以从本地存储的好友列表中检查
  // 或者调用API检查好友关系
  // 暂时返回 'none'，实际项目中应该查询真实的好友状态
  return 'none'
}

// 查看用户资料
const viewUserProfile = (user) => {
  if (user.isSelf) {
    uni.navigateTo({
      url: '/pages/profile/profile'
    })
  } else {
    uni.navigateTo({
      url: `/pages/user/profile?userId=${user._id}`
    })
  }
}

// 添加好友
const addFriend = async (user) => {
  try {
    uni.showLoading({ title: '发送中...' })
    
    const response = await sendFriendRequest({
      targetUserId: user._id,
      message: `你好，我是${authStore.user?.profile?.nickname || '用户'}` 
    })
    
    if (response.code === 200) {
      // 更新用户状态
      user.friendStatus = 'pending'
      
      uni.showToast({
        title: '好友请求已发送',
        icon: 'success'
      })
    }
  } catch (error) {
    console.error('添加好友失败:', error)
    uni.showToast({
      title: error.message || '添加失败',
      icon: 'none'
    })
  } finally {
    uni.hideLoading()
  }
}

// 加载更多
const loadMore = async () => {
  if (loadingMore.value || !hasMore.value) return
  
  loadingMore.value = true
  currentPage.value++
  await performSearch()
}

// 初始化
onMounted(() => {
  // 加载搜索历史
  const history = uni.getStorageSync('searchHistory') || []
  searchHistory.value = history
})
</script>

<style lang="scss" scoped>
.search-container {
  min-height: 100vh;
  background: #f5f5f5;
}

.search-header {
  display: flex;
  align-items: center;
  padding: 20rpx 30rpx;
  background: #fff;
  border-bottom: 1rpx solid #eee;

  .search-box {
    flex: 1;
    display: flex;
    align-items: center;
    background: #f5f5f5;
    border-radius: 30rpx;
    padding: 0 20rpx;
    margin-right: 20rpx;

    .search-icon {
      font-size: 28rpx;
      margin-right: 15rpx;
      color: #999;
    }

    .search-input {
      flex: 1;
      height: 60rpx;
      font-size: 28rpx;
      color: #333;
    }

    .clear-btn {
      padding: 10rpx;

      .clear-icon {
        font-size: 24rpx;
        color: #999;
        font-weight: bold;
      }
    }
  }

  .cancel-btn {
    font-size: 28rpx;
    color: #007AFF;
  }
}

.search-history, .hot-search {
  background: #fff;
  margin-top: 20rpx;
  padding: 30rpx;

  .history-header, .hot-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20rpx;

    .history-title, .hot-title {
      font-size: 30rpx;
      font-weight: 600;
      color: #333;
    }

    .clear-history {
      font-size: 24rpx;
      color: #999;
    }
  }

  .history-tags, .hot-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 15rpx;

    .history-tag, .hot-tag {
      padding: 12rpx 20rpx;
      background: #f5f5f5;
      border-radius: 20rpx;
      font-size: 26rpx;
      color: #666;
    }
  }
}

.search-results {
  margin-top: 20rpx;

  .loading {
    text-align: center;
    padding: 60rpx 0;
    color: #999;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 120rpx 0;

    .empty-icon {
      font-size: 120rpx;
      margin-bottom: 30rpx;
    }

    .empty-text {
      font-size: 30rpx;
      color: #666;
      margin-bottom: 10rpx;
    }

    .empty-tip {
      font-size: 24rpx;
      color: #999;
    }
  }

  .results-list {
    background: #fff;

    .user-item {
      display: flex;
      align-items: center;
      padding: 30rpx;
      border-bottom: 1rpx solid #f5f5f5;

      &:last-child {
        border-bottom: none;
      }

      .user-avatar {
        width: 80rpx;
        height: 80rpx;
        border-radius: 40rpx;
        margin-right: 20rpx;
      }

      .user-info {
        flex: 1;

        .user-main {
          display: flex;
          align-items: center;
          margin-bottom: 8rpx;

          .user-nickname {
            font-size: 32rpx;
            font-weight: 600;
            color: #333;
            margin-right: 10rpx;
          }

          .verified-badge {
            .verified-icon {
              font-size: 20rpx;
              color: #1AAD19;
              font-weight: bold;
            }
          }
        }

        .user-bio {
          font-size: 24rpx;
          color: #666;
          margin-bottom: 8rpx;
          line-height: 1.4;
        }

        .user-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 8rpx;
          margin-bottom: 8rpx;

          .user-tag {
            padding: 4rpx 12rpx;
            border-radius: 12rpx;
            font-size: 20rpx;
          }
        }

        .user-meta {
          display: flex;
          gap: 20rpx;

          .user-location, .user-age {
            font-size: 22rpx;
            color: #999;
          }
        }
      }

      .action-btn {
        .add-friend-btn {
          padding: 12rpx 24rpx;
          background: #007AFF;
          color: #fff;
          border: none;
          border-radius: 20rpx;
          font-size: 24rpx;

          &.added {
            background: #f5f5f5;
            color: #999;
          }

          &:disabled {
            background: #f5f5f5;
            color: #999;
          }
        }

        .self-tag {
          padding: 12rpx 24rpx;
          background: #f5f5f5;
          color: #999;
          border-radius: 20rpx;
          font-size: 24rpx;
        }
      }
    }
  }

  .load-more {
    text-align: center;
    padding: 30rpx 0;
    color: #007AFF;
    font-size: 28rpx;
  }
}
</style>
