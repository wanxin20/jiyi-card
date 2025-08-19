<script>
import { authStore } from '@/store/auth.js'
import { websocketInstance as socketStore } from '@/utils/websocket.js'

export default {
  onLaunch: function () {
    console.log("App Launch");
    
    // 初始化用户状态
    authStore.init()
    
    // 检查登录状态
    this.checkLoginStatus()
  },
  onShow: function () {
    console.log("App Show");
    
    // 每次显示时检查登录状态
    this.checkLoginStatus()
    
    // 如果用户已登录但Socket未连接，重新建立连接
    this.checkSocketConnection()
  },
  onHide: function () {
    console.log("App Hide");
  },
  
  methods: {
    // 检查登录状态
    checkLoginStatus() {
      const pages = getCurrentPages()
      const currentPage = pages[pages.length - 1]
      const currentRoute = currentPage ? currentPage.route : ''
      
      // 如果当前页面不是登录页且用户未登录，跳转到登录页
      if (!authStore.checkLoginStatus() && !currentRoute.includes('login')) {
        setTimeout(() => {
          uni.navigateTo({
            url: '/pages/login/login'
          })
        }, 500)
      }
    },
    
    // 检查Socket连接状态
    checkSocketConnection() {
      if (authStore.checkLoginStatus()) {
        const connectionStatus = socketStore.getConnectionStatus()
        
        // 如果用户已登录但Socket未连接且不在降级模式，尝试重新连接
        if (!connectionStatus.connected && !connectionStatus.fallbackMode) {
          console.log('🔄 检测到用户已登录但Socket未连接，尝试重新建立连接')
          authStore.initializeSocket()
        }
      }
    }
  }
};
</script>

<style lang="scss">
@import "uview-plus/index.scss";
@import "tailwindcss/base";
@import "tailwindcss/components";
@import "tailwindcss/utilities";
</style>
