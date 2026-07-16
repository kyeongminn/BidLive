<template>
  <div class="main-wrapper">
    <main-header @open-login="loginOpen = true" @open-register="registerOpen = true" />
    <div class="main-container">
      <aside class="sidebar hide-on-small"><main-sidebar /></aside>
      <main class="main-content"><router-view /></main>
    </div>
    <main-footer />
    <login-dialog :open="loginOpen" @close="loginOpen = false" />
    <register-dialog :open="registerOpen" @close="registerOpen = false" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import LoginDialog from './components/login-dialog.vue'
import RegisterDialog from './components/register-dialog.vue'
import MainHeader from './components/main-header.vue'
import MainSidebar from './components/main-sidebar.vue'
import MainFooter from './components/main-footer.vue'

defineOptions({ name: 'MainLayout' })

const loginOpen = ref(false)
const registerOpen = ref(false)
</script>

<style>
@import './main.css';
@import '../../common/css/common.css';
.main-wrapper { min-height: 100vh; display: flex; flex-direction: column !important; background: #f7f9fc; }
.main-container { display: flex; flex: 1; min-height: 0; }
.sidebar { width: 220px; flex: 0 0 220px; }
.main-content { flex: 1; min-width: 0; padding: 28px; }
@media (max-width: 700px) { .main-content { padding: 16px; } }
</style>
