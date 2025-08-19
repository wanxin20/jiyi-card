<template>
  <view class="flex flex-col min-h-screen bg-[#f5f5f5]">
    <view class="flex flex-col">
      <view
        class="flex flex-col bg-[#ededed] border-b-[2rpx] border-[#e0e0e0] pt-[108rpx] pb-[26rpx] px-[10rpx]"
      >
        <view class="flex flex-row justify-center items-center">
          <image
            class="w-[32rpx] h-[42rpx]"
            src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=c7155a12d37f98f29f6b9763c8921382.png"
            alt="记忆Card logo"
          />
          <text class="ml-[18rpx] text-[38rpx] font-bold text-black"
            >记忆Card</text
          >
        </view>
        <view
          class="mt-[24rpx] flex flex-row justify-between items-center pl-[40rpx]"
        >
          <image
            @click="goBack"
            class="w-[34rpx] h-[34rpx]"
            src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=ff74124b3e4a7eab40c83d3719702466.png"
            alt="知识库图标"
          />
          <text class="text-[28rpx]">AI知识库</text>
          <view
            @click="goUpload"
            class="flex flex-col justify-start items-center shrink-0 bg-[#ffa726] rounded-[10rpx] leading-[38rpx] px-[8rpx] py-[4rpx]"
          >
            <text class="text-[24rpx]">上传文件</text>
          </view>
        </view>
      </view>

      <view
        class="text-[32rpx] flex flex-col bg-[#f5f5f5] pt-[26rpx] px-[80rpx] overflow-y-auto h-[calc(100vh-400rpx)]"
      >
        <view class="flex flex-row justify-between items-center self-stretch">
          <text class="font-bold text-black">1. 基本信息</text>
          <image
            class="w-[38rpx] h-[38rpx]"
            src="https://ide.code.fun/api/image?token=689f4af56121d2001139b157&name=2679eb864164256bfdc16c1ff42ae03c.png"
            alt="展开/收起图标"
          />
        </view>

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >身份/背景：工业设计专业本科生</text
        >

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          主要领域：用户体验设计、产品原型开发、设计调研
        </text>

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          典型场景：设计学院课程项目、企业实习、跨学科合作研讨
        </text>

        <text class="mt-[32rpx] self-start font-bold text-black"
          >2. 能力与技能</text
        >

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          专业技能：民族志调研、用户旅程绘制、交互界面原型设计、产品可用性测试
        </text>

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          软技能：跨团队协作、项目管理、口头与书面表达能力、跨文化沟通
        </text>

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          工具与软件：Figma、Adobe Illustrator、Rhino 3D、Miro、Excel 数据分析
        </text>

        <text class="mt-[32rpx] self-start font-bold text-black"
          >3. 经验与成果</text
        >

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >项目类型：</text
        >

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >企业实习（设计与生产流程观察、调研分析）</text
        >

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >课程项目（用户研究与交互界面设计）</text
        >

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >个人创作（概念产品与交互原型）</text
        >

        <text class="mt-[32rpx] self-start text-[26rpx] font-medium text-black"
          >行业接触：消费电子、服务设计、文化创意产业</text
        >

        <text
          class="mt-[32rpx] self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
        >
          成就与产出：多份民族志调研报告、用户旅程分析图、功能性原型作品、设计展示文稿
        </text>

        <view class="mt-[32rpx] flex flex-col self-stretch mr-[32rpx]">
          <text class="self-start font-bold text-black">4. 兴趣与倾向</text>
          <text
            class="self-stretch text-[26rpx] font-medium text-black leading-[34rpx]"
          >
            关注方向：设计如何影响社会与文化、技术与人机交互的结合、用户情绪与体验优化
          </text>
        </view>
      </view>
    </view>

    <view
      class="absolute bottom-0 w-full text-center h-[120rpx] leading-[120rpx]"
    >
      <text
        class="mt-[8rpx] self-center text-[20rpx] font-medium text-[#464343]"
        >我们不会泄露任何相关您的信息</text
      >
    </view>
  </view>
</template>

<script setup>
const goUpload = () => {
  uni.navigateTo({
    url: '/pages/knowledge/upload/index',
  })
}
const goBack = () => {
  uni.navigateBack();
};
</script>

<style scoped lang="scss"></style>
