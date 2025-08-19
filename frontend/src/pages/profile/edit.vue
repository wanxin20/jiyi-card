<template>
  <view class="edit-profile-container">
    <!-- 头部导航 -->
    <view class="header">
      <view class="nav-bar">
        <image
          class="back-btn"
          src="@/static/images/back.png"
          @click="goBack"
        />
        <text class="title">编辑资料</text>
        <view class="header-actions">
          <text 
            class="cancel-btn"
            @click="cancelEdit"
          >
            取消
          </text>
          <text 
            class="save-btn"
            :class="{ 'disabled': saving || !hasChanges }"
            @click="saveProfile"
          >
            {{ saving ? '保存中...' : '保存' }}
          </text>
        </view>
      </view>
    </view>

    <!-- 表单内容 -->
    <view class="form-container">
      <!-- 头像编辑 -->
      <view class="form-item">
        <text class="label">头像</text>
        <view class="avatar-section">
          <image
            class="avatar"
            :src="profileForm.avatar || '@/static/images/default-avatar.png'"
            mode="aspectFill"
            @click="chooseAvatar"
          />
          <text class="avatar-tip">点击更换头像</text>
        </view>
      </view>

      <!-- 昵称编辑 -->
      <view class="form-item">
        <text class="label">昵称 <text class="required">*</text></text>
        <view class="input-wrapper">
          <input
            v-model="profileForm.nickname"
            class="input"
            placeholder="请输入昵称（1-20个字符）"
            maxlength="20"
            @input="onNicknameInput"
            @blur="checkNicknameAvailable"
          />
          <text class="char-count">{{ profileForm.nickname.length }}/20</text>
        </view>
        <view v-if="nicknameStatus.message" class="validation-message" :class="nicknameStatus.type">
          <text class="status-icon">
            {{ nicknameStatus.type === 'success' ? '✓' : nicknameStatus.type === 'error' ? '✗' : '⚠' }}
          </text>
          {{ nicknameStatus.message }}
        </view>
      </view>

      <!-- 个性签名 -->
      <view class="form-item">
        <text class="label">个性签名</text>
        <textarea
          v-model="profileForm.bio"
          class="textarea"
          placeholder="写下你的个性签名..."
          maxlength="200"
          show-confirm-bar
        />
        <text class="char-count">{{ (profileForm.bio || '').length }}/200</text>
      </view>

      <!-- 个人标签 -->
      <view class="form-item">
        <text class="label">个人标签</text>
        <view class="tags-container">
          <!-- 已选择的标签 -->
          <view v-if="selectedTags.length > 0" class="selected-tags">
            <view
              v-for="tag in selectedTags"
              :key="tag.id"
              class="tag-item selected"
              @click="removeTag(tag)"
            >
              <text class="tag-text">{{ tag.name }}</text>
              <text class="tag-remove">×</text>
            </view>
          </view>
          
          <!-- 添加标签按钮 -->
          <view class="add-tag-btn" @click="showTagSelector">
            <text class="add-icon">+</text>
            <text class="add-text">添加标签</text>
          </view>
          
          <!-- 标签选择器 -->
          <view v-if="showTagModal" class="tag-modal">
            <view class="tag-modal-content">
              <view class="tag-modal-header">
                <text class="modal-title">选择标签</text>
                <text class="modal-close" @click="hideTagSelector">×</text>
              </view>
              
              <!-- 搜索框 -->
              <view class="tag-search">
                <input
                  v-model="tagSearchKeyword"
                  class="tag-search-input"
                  placeholder="搜索标签..."
                  @input="onTagSearch"
                />
              </view>
              
              <!-- 推荐标签 -->
              <view class="tag-section">
                <text class="section-title">推荐标签</text>
                <view class="available-tags">
                  <view
                    v-for="tag in filteredSystemTags"
                    :key="tag.id"
                    class="tag-item available"
                    :class="{ 'disabled': isTagSelected(tag) }"
                    @click="addTag(tag)"
                  >
                    <text class="tag-text">{{ tag.name }}</text>
                  </view>
                </view>
              </view>
              
              <!-- 自定义标签输入 -->
              <view class="tag-section">
                <text class="section-title">自定义标签</text>
                <view class="custom-tag-input">
                  <input
                    v-model="customTagInput"
                    class="tag-input"
                    placeholder="输入自定义标签（最多10个字符）"
                    maxlength="10"
                    @confirm="addCustomTag"
                  />
                  <text class="tag-add-btn" @click="addCustomTag">添加</text>
                </view>
              </view>
            </view>
          </view>
        </view>
        <text class="tag-tip">最多选择8个标签，帮助其他人更好地了解你</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { authStore } from '@/store/auth.js'
import { updateUserProfile, checkNickname, uploadImage, getUserProfileTags, updateUserProfileTags, getSystemTags } from '@/api/index.js'

// 表单数据
const profileForm = reactive({
  nickname: '',
  avatar: '',
  bio: ''
})

// 状态管理
const saving = ref(false)
const originalNickname = ref('')

// 标签相关数据
const selectedTags = ref([])
const originalTags = ref([])
const systemTags = ref([])
const showTagModal = ref(false)
const tagSearchKeyword = ref('')
const customTagInput = ref('')

// 昵称验证状态
const nicknameStatus = reactive({
  type: '', // 'success', 'error', 'warning'
  message: ''
})



// 过滤系统标签
const filteredSystemTags = computed(() => {
  if (!tagSearchKeyword.value) {
    return systemTags.value
  }
  return systemTags.value.filter(tag => 
    tag.name.toLowerCase().includes(tagSearchKeyword.value.toLowerCase())
  )
})

// 检查是否有修改
const hasChanges = computed(() => {
  // 检查基本信息是否有变化
  const basicInfoChanged = profileForm.nickname !== originalNickname.value ||
    profileForm.avatar !== (authStore.user?.profile?.avatar || '') ||
    profileForm.bio !== (authStore.user?.profile?.bio || '')
  
  // 检查标签是否有变化
  const tagsChanged = JSON.stringify(selectedTags.value.map(t => t.id).sort()) !== 
    JSON.stringify(originalTags.value.map(t => t.id).sort())
  
  return basicInfoChanged || tagsChanged
})

// 返回上一页
const goBack = () => {
  uni.navigateBack()
}

// 昵称输入处理
const onNicknameInput = () => {
  nicknameStatus.type = ''
  nicknameStatus.message = ''
  
  if (!profileForm.nickname.trim()) {
    nicknameStatus.type = 'error'
    nicknameStatus.message = '昵称不能为空'
    return
  }
  
  if (profileForm.nickname.length > 20) {
    nicknameStatus.type = 'error'
    nicknameStatus.message = '昵称不能超过20个字符'
    return
  }
}

// 检查昵称可用性并自动保存
const checkNicknameAvailable = async () => {
  // 清除之前的状态
  nicknameStatus.type = ''
  nicknameStatus.message = ''
  
  if (!profileForm.nickname.trim()) return
  
  // 如果昵称没有改变，不需要检查
  if (profileForm.nickname === originalNickname.value) {
    nicknameStatus.type = 'success'
    nicknameStatus.message = '当前昵称'
    return
  }
  
  try {
    // 先检查昵称是否可用
    const checkResponse = await checkNickname(profileForm.nickname)
    if (checkResponse.code === 200) {
      if (checkResponse.data.isAvailable) {
        // 昵称可用，自动保存
        nicknameStatus.type = 'success'
        nicknameStatus.message = '正在保存...'
        
        // 自动保存昵称到数据库
        await saveNicknameOnly()
        
      } else {
        nicknameStatus.type = 'error'
        nicknameStatus.message = '该名称已被占用，请更换'
      }
    }
  } catch (error) {
    console.error('检查昵称失败:', error)
    nicknameStatus.type = 'error'
    nicknameStatus.message = '该名称已被占用，请更换'
  }
}

// 仅保存昵称到数据库
const saveNicknameOnly = async () => {
  try {
    // 获取当前用户完整信息，然后只更新昵称
    const currentUser = authStore.user
    if (!currentUser) {
      throw new Error('用户信息不存在')
    }
    
    // 构建完整的profile数据，确保所有必需字段都存在
    const updateData = {
      profile: {
        ...currentUser.profile, // 保留现有的所有字段
        nickname: profileForm.nickname // 只更新昵称
      }
    }
    
    const response = await updateUserProfile(updateData)
    
    if (response.code === 200) {
      // 更新本地用户信息
      authStore.updateUser(response.data)
      
      // 更新原始昵称
      originalNickname.value = profileForm.nickname
      
      nicknameStatus.type = 'success'
      nicknameStatus.message = '昵称已保存'
      
      // 显示成功提示
      uni.showToast({
        title: '昵称保存成功',
        icon: 'success',
        duration: 1500
      })
    }
  } catch (error) {
    console.error('保存昵称失败:', error)
    nicknameStatus.type = 'error'
    nicknameStatus.message = '保存失败，请重试'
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
        
        // 这里需要实现图片上传
        // const uploadResult = await uploadImage(res.tempFilePaths[0], 'avatar')
        // profileForm.avatar = uploadResult.data.url
        
        // 临时使用本地图片
        profileForm.avatar = res.tempFilePaths[0]
        
        uni.hideLoading()
        uni.showToast({
          title: '头像更新成功',
          icon: 'success'
        })
      } catch (error) {
        uni.hideLoading()
        uni.showToast({
          title: '头像上传失败',
          icon: 'none'
        })
      }
    }
  })
}

// 标签相关方法
const showTagSelector = () => {
  showTagModal.value = true
}

const hideTagSelector = () => {
  showTagModal.value = false
  tagSearchKeyword.value = ''
  customTagInput.value = ''
}

const isTagSelected = (tag) => {
  return selectedTags.value.some(t => t.id === tag.id)
}

const addTag = (tag) => {
  if (isTagSelected(tag)) return
  
  if (selectedTags.value.length >= 8) {
    uni.showToast({
      title: '最多选择8个标签',
      icon: 'none'
    })
    return
  }
  
  selectedTags.value.push({ ...tag })
}

const removeTag = (tag) => {
  const index = selectedTags.value.findIndex(t => t.id === tag.id)
  if (index > -1) {
    selectedTags.value.splice(index, 1)
  }
}

const addCustomTag = () => {
  const tagName = customTagInput.value.trim()
  if (!tagName) return
  
  if (selectedTags.value.length >= 8) {
    uni.showToast({
      title: '最多选择8个标签',
      icon: 'none'
    })
    return
  }
  
  // 检查是否已存在相同标签
  const exists = selectedTags.value.some(t => t.name === tagName)
  if (exists) {
    uni.showToast({
      title: '标签已存在',
      icon: 'none'
    })
    return
  }
  
  // 创建自定义标签（使用时间戳作为临时ID）
  const newTag = {
    id: `custom_${Date.now()}`,
    name: tagName,
    type: 'custom'
  }
  
  selectedTags.value.push(newTag)
  customTagInput.value = ''
}

const onTagSearch = () => {
  // 搜索逻辑已在计算属性中实现
}

// 取消编辑，恢复原始状态
const cancelEdit = () => {
  // 恢复标签状态
  selectedTags.value = [...originalTags.value]
  
  // 恢复表单数据
  initData()
  
  // 清除昵称状态
  nicknameStatus.type = ''
  nicknameStatus.message = ''
  
  uni.showToast({
    title: '已取消修改',
    icon: 'none'
  })
}

// 保存所有资料
const saveProfile = async () => {
  if (saving.value) return
  
  // 验证必填项
  if (!profileForm.nickname.trim()) {
    uni.showToast({
      title: '请输入昵称',
      icon: 'none'
    })
    return
  }
  
  // 检查昵称状态
  if (nicknameStatus.type === 'error') {
    uni.showToast({
      title: nicknameStatus.message,
      icon: 'none'
    })
    return
  }
  
  try {
    saving.value = true
    
    // 构建要保存的数据（排除昵称，因为昵称已经自动保存了）
    const updateData = {
      profile: {
        avatar: profileForm.avatar,
        bio: profileForm.bio
      }
    }
    
    // 如果昵称有变化且还没保存，也包含昵称
    if (profileForm.nickname !== originalNickname.value) {
      updateData.profile.nickname = profileForm.nickname
    }
    
    // 保存基本资料
    const response = await updateUserProfile(updateData)
    
    if (response.code === 200) {
      // 更新本地用户信息
      authStore.updateUser(response.data)
      
      // 如果标签有变化，保存标签
      const tagsChanged = JSON.stringify(selectedTags.value.map(t => t.id).sort()) !== 
        JSON.stringify(originalTags.value.map(t => t.id).sort())
      
      if (tagsChanged) {
        await updateUserProfileTags({
          tags: selectedTags.value.map(tag => ({
            id: tag.id,
            name: tag.name,
            type: tag.type || 'system'
          }))
        })
        
        // 更新原始标签状态
        originalTags.value = [...selectedTags.value]
      }
      
      uni.showToast({
        title: '资料保存成功',
        icon: 'success'
      })
      
      setTimeout(() => {
        uni.navigateBack()
      }, 1500)
    }
  } catch (error) {
    console.error('保存失败:', error)
    uni.showToast({
      title: error.message || '保存失败',
      icon: 'none'
    })
  } finally {
    saving.value = false
  }
}

// 初始化数据
const initData = () => {
  if (authStore.user) {
    const user = authStore.user
    profileForm.nickname = user.profile.nickname || ''
    profileForm.avatar = user.profile.avatar || ''
    profileForm.bio = user.profile.bio || ''
    
    originalNickname.value = user.profile.nickname || ''
  }
}

// 加载用户标签
const loadUserTags = async () => {
  try {
    const response = await getUserProfileTags()
    if (response.code === 200) {
      selectedTags.value = response.data || []
      originalTags.value = [...selectedTags.value]
    }
  } catch (error) {
    console.error('加载用户标签失败:', error)
  }
}

// 加载系统标签
const loadSystemTags = async () => {
  try {
    const response = await getSystemTags({ limit: 50 })
    if (response.code === 200) {
      systemTags.value = response.data || []
    }
  } catch (error) {
    console.error('加载系统标签失败:', error)
  }
}

onMounted(async () => {
  initData()
  await Promise.all([
    loadUserTags(),
    loadSystemTags()
  ])
})
</script>

<style lang="scss" scoped>
.edit-profile-container {
  min-height: 100vh;
  background: #f5f5f5;
}

.header {
  background: #fff;
  border-bottom: 1rpx solid #eee;

  .nav-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20rpx 30rpx;
    height: 88rpx;

    .back-btn {
      width: 40rpx;
      height: 40rpx;
    }

    .title {
      font-size: 36rpx;
      font-weight: 600;
      color: #333;
    }

    .cancel-btn {
      font-size: 32rpx;
      color: #666;
      font-weight: 500;
      
      &:hover {
        color: #333;
      }
    }

    .save-btn {
      font-size: 32rpx;
      color: #007AFF;
      font-weight: 500;

      &.disabled {
        color: #999;
      }
    }
  }
}

.form-container {
  padding: 40rpx 30rpx;
}

.form-item {
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx 30rpx;
  margin-bottom: 30rpx;

  .label {
    display: block;
    font-size: 32rpx;
    font-weight: 600;
    color: #333;
    margin-bottom: 20rpx;

    .required {
      color: #ff4d4f;
    }
  }

  .input-wrapper {
    position: relative;
  }

  .input {
    width: 100%;
    height: 80rpx;
    font-size: 30rpx;
    color: #333;
    border: 2rpx solid #e8e8e8;
    border-radius: 12rpx;
    padding: 0 20rpx;
    box-sizing: border-box;

    &:focus {
      border-color: #007AFF;
    }
  }

  .textarea {
    width: 100%;
    min-height: 120rpx;
    font-size: 30rpx;
    color: #333;
    border: 2rpx solid #e8e8e8;
    border-radius: 12rpx;
    padding: 20rpx;
    box-sizing: border-box;
    line-height: 1.5;

    &:focus {
      border-color: #007AFF;
    }
  }

  .char-count {
    position: absolute;
    right: 20rpx;
    top: 50%;
    transform: translateY(-50%);
    font-size: 24rpx;
    color: #999;
  }

  .validation-message {
    margin-top: 15rpx;
    font-size: 24rpx;
    display: flex;
    align-items: center;

    .status-icon {
      margin-right: 8rpx;
      font-weight: bold;
    }

    &.success {
      color: #52c41a;
    }

    &.error {
      color: #ff4d4f;
    }

    &.warning {
      color: #faad14;
    }
  }
}

.avatar-section {
  display: flex;
  align-items: center;

  .avatar {
    width: 120rpx;
    height: 120rpx;
    border-radius: 60rpx;
    margin-right: 30rpx;
  }

  .avatar-tip {
    font-size: 28rpx;
    color: #666;
  }
}



// 标签相关样式
.tags-container {
  position: relative;
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 15rpx;
  margin-bottom: 20rpx;
}

.tag-item {
  display: flex;
  align-items: center;
  padding: 12rpx 20rpx;
  border-radius: 20rpx;
  font-size: 26rpx;
  cursor: pointer;
  transition: all 0.3s ease;

  &.selected {
    background: #007AFF;
    color: #fff;

    .tag-text {
      color: #fff;
    }

    .tag-remove {
      margin-left: 10rpx;
      font-size: 32rpx;
      font-weight: bold;
      color: rgba(255, 255, 255, 0.8);
    }
  }

  &.available {
    background: #f0f8ff;
    border: 2rpx solid #e8f4ff;
    color: #007AFF;

    &.disabled {
      background: #f5f5f5;
      color: #999;
      border-color: #e8e8e8;
      cursor: not-allowed;
    }

    &:not(.disabled):hover {
      background: #e6f3ff;
      border-color: #007AFF;
    }
  }

  .tag-text {
    font-size: 26rpx;
  }
}

.add-tag-btn {
  display: flex;
  align-items: center;
  padding: 12rpx 20rpx;
  border: 2rpx dashed #ccc;
  border-radius: 20rpx;
  background: #fafafa;
  color: #666;
  font-size: 26rpx;
  cursor: pointer;

  &:hover {
    border-color: #007AFF;
    color: #007AFF;
  }

  .add-icon {
    margin-right: 8rpx;
    font-size: 28rpx;
    font-weight: bold;
  }
}

.tag-tip {
  margin-top: 15rpx;
  font-size: 24rpx;
  color: #999;
}

.tag-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.tag-modal-content {
  width: 90%;
  max-width: 600rpx;
  max-height: 80%;
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx 30rpx;
  overflow-y: auto;
}

.tag-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 30rpx;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid #f0f0f0;

  .modal-title {
    font-size: 32rpx;
    font-weight: 600;
    color: #333;
  }

  .modal-close {
    font-size: 40rpx;
    color: #999;
    cursor: pointer;
    line-height: 1;

    &:hover {
      color: #333;
    }
  }
}

.tag-search {
  margin-bottom: 30rpx;

  .tag-search-input {
    width: 100%;
    height: 70rpx;
    padding: 0 20rpx;
    border: 2rpx solid #e8e8e8;
    border-radius: 12rpx;
    font-size: 28rpx;
    color: #333;

    &:focus {
      border-color: #007AFF;
    }
  }
}

.tag-section {
  margin-bottom: 30rpx;

  .section-title {
    display: block;
    font-size: 28rpx;
    font-weight: 600;
    color: #333;
    margin-bottom: 20rpx;
  }
}

.available-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 15rpx;
}

.custom-tag-input {
  display: flex;
  align-items: center;
  gap: 20rpx;

  .tag-input {
    flex: 1;
    height: 70rpx;
    padding: 0 20rpx;
    border: 2rpx solid #e8e8e8;
    border-radius: 12rpx;
    font-size: 28rpx;
    color: #333;

    &:focus {
      border-color: #007AFF;
    }
  }

  .tag-add-btn {
    padding: 15rpx 30rpx;
    background: #007AFF;
    color: #fff;
    border-radius: 12rpx;
    font-size: 28rpx;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
      background: #0056d9;
    }
  }
}
</style>
