<template>
  <view class="search-button" @click="goToSearch">
    <image class="search-icon" src="@/static/images/search.png" />
    <text class="search-text">{{ placeholder }}</text>
  </view>
</template>

<script setup>
import { defineProps } from 'vue'

const props = defineProps({
  placeholder: {
    type: String,
    default: '搜索用户'
  }
})

const goToSearch = () => {
  uni.navigateTo({
    url: '/pages/search/index'
  })
}
</script>

<style lang="scss" scoped>
.search-button {
  display: flex;
  align-items: center;
  background: #f5f5f5;
  border-radius: 25rpx;
  padding: 20rpx 30rpx;
  margin: 20rpx 30rpx;

  .search-icon {
    width: 32rpx;
    height: 32rpx;
    margin-right: 15rpx;
  }

  .search-text {
    font-size: 28rpx;
    color: #999;
  }
}
</style>
