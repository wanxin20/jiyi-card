<template>
  <view class="flex flex-col min-h-screen bg-[#f5f5f5]">
    <!-- 头部区域 -->
    <view class="relative flex flex-row items-center justify-between bg-[#ededed] border-b border-[#e0e0e0] pt-[112rpx] pb-[30rpx] px-[10rpx]">
      <image
        class="w-[34rpx] h-[34rpx]"
        src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=ff74124b3e4a7eab40c83d3719702466.png"
        alt="返回图标"
        @click="goBack"
      />
      <text class="text-[32rpx] font-bold text-[#000000]">名片设计</text>
      <text class="opacity-0">名片</text>
    </view>

    <!-- 内容区域 -->
    <view class="flex-1">
      <!-- 姓名 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[36rpx] px-[66rpx]" @click="goProfile('name')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">姓名</text>
        <view class="flex flex-row items-center mr-[4rpx]">
          <text class="text-[24rpx] font-medium text-[#000000] leading-[22rpx]">李小画</text>
          <image
            class="ml-[14rpx] shrink-0 w-[32rpx] h-[32rpx]"
            src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
            alt="编辑图标"
          />
        </view>
      </view>

      <!-- 行业 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[36rpx] px-[66rpx]" @click="goProfile('industry')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">行业</text>
        <view class="flex flex-row items-center mr-[4rpx]">
          <text class="text-[24rpx] font-medium text-[#000000] leading-[22rpx]">设计、医药</text>
          <image
            class="ml-[12rpx] shrink-0 w-[32rpx] h-[32rpx]"
            src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
            alt="编辑图标"
          />
        </view>
      </view>

      <!-- 职业 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[36rpx] px-[66rpx]" @click="goProfile('job')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">职业</text>
        <view class="flex flex-row items-center mr-[4rpx]">
          <text class="text-[24rpx] font-medium text-[#000000] leading-[22rpx]">设计师</text>
          <image
            class="ml-[12rpx] shrink-0 w-[32rpx] h-[32rpx]"
            src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
            alt="编辑图标"
          />
        </view>
      </view>

      <!-- 公司 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[23rpx] px-[66rpx]" @click="goProfile('company')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">公司</text>
        <view class="flex flex-col w-[409rpx]">
          <view class="flex flex-col items-end self-stretch">
            <text class="text-[24rpx] font-medium text-[#000000] leading-[22rpx] mr-[42rpx]">AAA有限公司</text>
            <image
              class="shrink-0 w-[32rpx] h-[32rpx] mt-[-12rpx]"
              src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
              alt="编辑图标"
            />
          </view>
          <text class="self-start text-[24rpx] font-medium text-[#000000] leading-[22rpx] mt-[-8rpx]">深圳市南山区金色商业街001号商铺</text>
        </view>
      </view>

      <!-- 电话 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[36rpx] px-[69rpx]" @click="goProfile('phone')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">电话</text>
        <view class="flex flex-row items-center">
          <text class="text-[24rpx] font-medium text-[#000000] leading-[17rpx]">11111111111</text>
          <image
            class="ml-[14rpx] shrink-0 w-[32rpx] h-[32rpx]"
            src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
            alt="编辑图标"
          />
        </view>
      </view>

      <!-- 邮箱 -->
      <view class="flex flex-row justify-between items-center bg-[#ffffff] border-b border-[#e0e0e0] py-[36rpx] px-[66rpx]" @click="goProfile('email')">
        <text class="text-[32rpx] font-medium text-[#000000] leading-[28rpx]">邮箱</text>
        <view class="flex flex-row items-center">
          <text class="text-[24rpx] font-medium text-[#000000] leading-[17rpx]">11111111111</text>
          <image
            class="ml-[14rpx] shrink-0 w-[32rpx] h-[32rpx]"
            src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=3bc744a8dc258539c6ad4fc1547dd479.png"
            alt="编辑图标"
          />
        </view>
      </view>

      <!-- 预览区域 -->
      <view class="flex flex-col items-center bg-[#ededed] py-[27rpx] px-0">
        <text class="text-[32rpx] font-bold text-[#000000] leading-[29rpx]">预览</text>
        <image
          class="mt-[36rpx] w-[571rpx] h-[336rpx]"
          src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=676ef6f48984a49730fccad4ab51f7d7.png"
          alt="名片预览图"
        />
      </view>
    </view>
  </view>
</template>

<script setup>
const goBack = () => {
  uni.navigateBack({ delta: 1 })
}
const goProfile = (type) => {
  uni.navigateTo({
    url: '/pages/profile/index?type=' + type
  })
}
</script>

<style scoped lang="scss">
</style>
    