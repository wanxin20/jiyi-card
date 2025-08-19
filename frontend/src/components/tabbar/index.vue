<script setup>
import { onShow } from "@dcloudio/uni-app";
import { defineProps } from "vue";

const props = defineProps(["page"]);
const page = props.page;

const click = (i) => {
  let url = "";
  if (i == 0) {
    url = "/pages/index/index";
  } else if (i == 1) {
    url = "/pages/communicate/index";
  } else {
    url = "/pages/user/index";
  }

  uni.switchTab({
    url,
  });
};

const change = (e) => {
  console.log(e);
};

onShow(() => {
  uni.hideTabBar();
});
</script>

<template>
  <up-tabbar
    :value="page"
    @change="change"
    :fixed="true"
    :placeholder="true"
    :safeAreaInsetBottom="true"
    :border="false"
    zIndex="99"
    activeColor="#FFA726"
  >
    <up-tabbar-item text="聊天" @click="click">
      <template #active-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/chat-active.png"
        ></image>
      </template>
      <template #inactive-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/chat.png"
        ></image>
      </template>
    </up-tabbar-item>
    <up-tabbar-item text="联系人" @click="click">
      <template #active-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/contact-active.png"
        ></image>
      </template>
      <template #inactive-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/contact.png"
        ></image>
      </template>
    </up-tabbar-item>
    <up-tabbar-item text="我" @click="click">
      <template #active-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/user-active.png"
        ></image>
      </template>
      <template #inactive-icon>
        <image
          class="w-[64rpx] h-[64rpx]"
          src="/static/icon/tabbar/user.png"
        ></image>
      </template>
    </up-tabbar-item>
  </up-tabbar>
</template>

<style lang="scss" scoped>
::v-deep .u-tabbar-item {
  padding: 40rpx 0 0 !important;
}
</style>
