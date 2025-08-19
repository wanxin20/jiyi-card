<template>
  <view class="flex flex-col bg-[#ececec] min-h-screen px-[10rpx] py-[110rpx]">
    <!-- 顶部区域 -->
    <image
      class="w-[220rpx] h-[48rpx] mx-auto mb-[22rpx]"
      src="@/static/images/logo.png"
      mode="scaleToFill"
    />
    <view class="flex flex-row justify-between items-center px-[56rpx]">
      <image
        class="w-[33rpx] h-[33rpx]"
        src="https://ide.code.fun/api/image?token=689cca426121d20011397cab&name=ff74124b3e4a7eab40c83d3719702466.png"
        alt="返回图标"
        @click="goBack"
      />
      <text class="text-[31rpx] font-bold text-[#000000] leading-[29rpx]">{{
        type
      }}</text>
      <view
        class="flex flex-col justify-center items-center shrink-0 bg-[#ffa726] rounded-[9rpx] w-[68rpx] h-[36rpx] py-[7rpx] px-0"
      >
        <text
          class="text-[19rpx] font-medium text-[#000000] leading-[18rpx]"
          @click="saveName"
          >保存</text
        >
      </view>
    </view>

    <!-- 输入区域 -->
    <view class="flex flex-col mt-[50rpx] px-[77rpx]">
      <input
        v-model="name"
        class="text-[30rpx] py-[10rpx] w-full"
        :placeholder="`请输入${type}`"
        maxlength="20"
        @input="updateCount"
      />
      <text class="self-end text-[19rpx] font-medium text-[#989197]"
        >{{ count }}/20</text
      >
      <view class="self-stretch h-[2rpx] bg-[#e0e0e0] mt-[6rpx]"></view>
    </view>
  </view>
</template>

<script setup>
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";

// 响应式变量
const name = ref("");
const count = ref(0);
const type = ref("");

const goBack = () => {
  uni.navigateBack({ delta: 1 });
};

// 更新输入字数计数
const updateCount = () => {
  count.value = name.value.length;
};

// 保存姓名逻辑
const saveName = () => {
  if (name.value.trim()) {
    // 保存到本地存储
    uni.setStorageSync("userName", name.value);

    // 显示成功提示
    uni.showToast({
      title: "保存成功",
      icon: "success",
      duration: 2000,
    });

    // 保存成功后返回上一页
    setTimeout(() => {
      uni.navigateBack();
    }, 1000);
  } else {
    uni.showToast({
      title: "请输入姓名",
      icon: "none",
      duration: 2000,
    });
  }
};

// 页面加载时获取已保存的姓名
onLoad((options) => {
  const savedName = uni.getStorageSync("userName");
  if (savedName) {
    name.value = savedName;
    count.value = savedName.length;
  }
  if (options.type == "name") {
    type.value = "姓名";
  } else if (options.type == "phone") {
    type.value = "手机号";
  } else if (options.type == "email") {
    type.value = "邮箱";
  } else if (options.type == "industry") {
    type.value = "行业";
  } else if (options.type == "company") {
    type.value = "公司";
  } else if (options.type == "job") {
    type.value = "职业";
  }
});
</script>

<style scoped lang="scss">
/* 输入框样式优化 */
input {
  outline: none;
  border: none;
  background: transparent;
  color: #000000;
}

input::placeholder {
  color: #c0c0c0;
}
</style>
