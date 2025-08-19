export const goUrl = (url, type = 1) => {
  if (type == 1) {
    return uni.navigateTo({
      url
    })
  } else {
    return uni.switchTab({
      url
    })
  }
}