<template>
  <view
    class="flex flex-col min-h-screen bg-[#f5f5f5] pb-[60rpx] overflow-y-auto overflow-x-hidden"
  >
    <!-- 顶部区域 -->
    <view
      class="flex flex-col self-stretch bg-[#ededed] border-b-[2rpx] border-[#e0e0e0] py-[78rpx]"
    >
      <view class="flex flex-row justify-center items-center">
        <image
          @click="goBack"
          class="w-[32rpx] h-[42rpx]"
          src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=c7155a12d37f98f29f6b9763c8921382.png"
          alt="记忆Card logo"
        />
        <text class="ml-[18rpx] text-[38rpx] font-bold text-black"
          >记忆Card</text
        >
      </view>

      <view
        class="mt-[28rpx] flex flex-row justify-center items-center relative px-[10rpx]"
      >
        <image
          class="w-[32rpx] h-[32rpx] absolute left-[10rpx] top-1/2 -translate-y-1/2"
          src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=ff74124b3e4a7eab40c83d3719702466.png"
          alt="上传图标"
        />
        <text class="text-[26rpx] font-medium text-black">上传文件</text>
      </view>
    </view>

    <!-- 团队图标 -->
    <image
      class="self-start ml-[78rpx] mt-[260rpx] rounded-[10rpx] w-[96rpx] h-[96rpx]"
      src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=0558080268eb8b32359b149c51d71762.png"
      alt="团队图标"
    />

    <!-- 欢迎文本 -->
    <text class="self-center mt-[62rpx] text-[30rpx] font-bold text-black"
      >我们是记忆Card团队，很高兴能为您服务！</text
    >

    <!-- 说明文本 -->
    <text
      class="self-center mt-[46rpx] text-[26rpx] font-medium text-black w-[590rpx] leading-[34rpx]"
    >
      请将能描述或符合您身份的文字、文件或图片等内容上传于此，我们将创造您的专属AI代理人
    </text>

    <!-- 输入区域 -->
    <view
      class="flex flex-col self-center mt-[66rpx] p-[24rpx] bg-white rounded-[20rpx] w-[634rpx]"
    >
      <text class="self-start text-[26rpx] text-[#adadaf]"
        >给记忆Card发送文字</text
      >
      <view class="mt-[60rpx] flex flex-row justify-end self-stretch">
        <image
          class="w-[44rpx] h-[44rpx]"
          src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=8082a64533c369d95d7077ef15aa86a7.png"
          alt="附件图标"
        />
        <image
          class="ml-[34rpx] w-[44rpx] h-[44rpx] rounded-full"
          src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=2bdbdeb0c435fa2431d43488e5c39e5c.png"
          alt="发送图标"
        />
      </view>
    </view>

    <!-- 隐私说明 -->
    <text class="self-center mt-[540rpx] text-[20rpx] text-[#464343]"
      >我们不会泄露任何相关您的信息</text
    >
  </view>
</template>

<script setup>
const goBack = () => {
  uni.navigateBack();
};
</script>

<style scoped lang="scss">
</style>
