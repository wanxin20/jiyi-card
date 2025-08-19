const shareSuccess = async () => {
}

const shareFail = () => {
  uni.showToast({
    title: '分享失败',
    icon: 'none'
  })
}

export default {
  data() {
    return {
      // 默认的分享参数
      share: {
        title: '橙势之星',
        path: '/pages/index/index', // 默认分享路径
        imageUrl: '', // 默认分享图片
        desc: '',
        content: ''
      }
    }
  },
  async onShareAppMessage(res) {
    console.log('全局分享', res)
    shareSuccess()
    let shareInfo = res.target?.dataset?.shareinfo || this.share;
    console.log('分享参数:', shareInfo); // 确认参数是否完整
    return {
      ...shareInfo,
      success(res) {
        shareSuccess()
      },
      fail(res) {
        shareFail()
      }
    }
  },
  // 分享到朋友圈
  async onShareTimeline(res) {
    console.log('全局分享', res)
    shareSuccess()
    let shareInfo = res.target?.dataset?.shareinfo || this.share;
    return {
      ...shareInfo,
      success(res) {
        shareSuccess()
      },
      fail(res) {
        shareFail()
      }
    }
  },
}
