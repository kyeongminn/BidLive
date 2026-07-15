<template>
  <div class="main-wrapper">
    <main-header
      :height="'70px'"
      @openLoginDialog="onOpenLoginDialog"
      @openRegisterDialog="onOpenRegisterDialog"
      @openProfileDialog="onOpenProfileDialog"/>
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
    <profile-dialog
      :open="profileDialogOpen"
      @closeProfileDialog="onCloseProfileDialog"/>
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
}

.sidebar {
  display: flex;
  flex-shrink: 0;
}

.main-content {
  flex: 1;
  padding: 20px;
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
import LoginDialog from './components/login-dialog'
import RegisterDialog from './components/register-dialog'
import ProfileDialog from './components/profile-dialog'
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
    RegisterDialog,
    ProfileDialog
  },
  data() {
    return {
      loginDialogOpen: false,
      registerDialogOpen: false,
      profileDialogOpen: false
    }
  },
  created() {
    // 페이지 진입 시 토큰이 존재하면 본인 정보를 조회하여 로그인 상태를 복원한다.
    if (this.$store.getters['accountStore/getToken']) {
      this.$store.dispatch('accountStore/fetchMeAction').catch(() => {})
    }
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
    },
    onOpenProfileDialog() {
      this.profileDialogOpen = true
    },
    onCloseProfileDialog() {
      this.profileDialogOpen = false
    }
  }
}
</script>
