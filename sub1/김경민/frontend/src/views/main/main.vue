<template>
  <div class="main-wrapper">
    <main-header
      :height="'70px'"
      @openLoginDialog="onOpenLoginDialog"
      @openRegisterDialog="onOpenRegisterDialog"/>
    <div class="main-container">
      <aside class="sidebar hide-on-small" style="width: 240px;">
        <main-sidebar :width="'240px'"/>
      </aside>
      <main class="main-content">
        <router-view></router-view>
      </main>
    </div>
    <main-footer :height="'110px'"/>
    <login-dialog
      :open="loginDialogOpen"
      @closeLoginDialog="onCloseLoginDialog"/>
    <register-dialog
      :open="registerDialogOpen"
      @closeRegisterDialog="onCloseRegisterDialog"/>
  </div>
</template>

<style>
@import './main.css';
@import '../../common/css/common.css';

.main-wrapper {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.main-container {
  display: flex;
  flex: 1;
  min-height: 0;
}

.sidebar {
  display: flex;
  flex-shrink: 0;
}

.main-content {
  flex: 1;
  padding: 20px;
  min-width: 0;
  overflow-y: auto;
}

.hide-on-small {
  display: none;
}

@media (min-width: 768px) {
  .hide-on-small {
    display: block;
  }
}
</style>

<script>
import { onMounted } from 'vue'
import { useStore } from 'vuex'
import LoginDialog from './components/login-dialog'
import RegisterDialog from './components/register-dialog'
import MainHeader from './components/main-header'
import MainSidebar from './components/main-sidebar'
import MainFooter from './components/main-footer'

export default {
  name: 'Main',
  components: {
    MainHeader,
    MainSidebar,
    MainFooter,
    LoginDialog,
    RegisterDialog
  },
  data() {
    return {
      loginDialogOpen: false,
      registerDialogOpen: false
    }
  },
  setup() {
    const store = useStore()

    onMounted(async () => {
      if (store.getters['accountStore/isLoggedIn']) {
        try {
          await store.dispatch('accountStore/fetchMyProfileAction')
        } catch (e) {
          console.error('내 정보 조회 실패', e)
        }
      }
    })
  },
  methods: {
    onOpenLoginDialog() {
      this.loginDialogOpen = true
    },
    onCloseLoginDialog() {
      this.loginDialogOpen = false
    },
    onOpenRegisterDialog() {
      this.registerDialogOpen = true
    },
    onCloseRegisterDialog() {
      this.registerDialogOpen = false
    }
  }
}
</script>
