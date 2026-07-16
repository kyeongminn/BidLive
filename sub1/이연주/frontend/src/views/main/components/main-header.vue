<template>
  <header class="main-header">
    <button class="logo-button" aria-label="홈으로 이동" @click="goHome"><span class="ic-logo" /></button>
    <div class="desktop-actions hide-on-small">
      <el-input v-model="search" class="header-search" clearable placeholder="방 이름 검색" @keyup.enter="applySearch" @clear="applySearch">
        <template #append><el-button aria-label="검색" @click="applySearch">검색</el-button></template>
      </el-input>
      <template v-if="!isAuthenticated">
        <el-button @click="$emit('open-register')">회원가입</el-button>
        <el-button type="primary" @click="$emit('open-login')">로그인</el-button>
      </template>
      <template v-else>
        <span class="user-name">{{ user?.name || user?.user_id || user?.userId }}님</span>
        <el-button @click="logout">로그아웃</el-button>
      </template>
    </div>
    <el-button class="hide-on-big" text aria-label="메뉴 열기" @click="drawer = true">☰</el-button>
    <el-drawer v-model="drawer" direction="ltr" size="280px" title="메뉴">
      <nav class="mobile-nav">
        <el-button v-for="item in menuItems" :key="item.name" text @click="navigate(item)">{{ item.label }}</el-button>
        <template v-if="!isAuthenticated">
          <el-button @click="$emit('open-register'); drawer = false">회원가입</el-button>
          <el-button type="primary" @click="$emit('open-login'); drawer = false">로그인</el-button>
        </template>
        <el-button v-else @click="logout">로그아웃</el-button>
      </nav>
    </el-drawer>
  </header>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'

defineEmits(['open-login', 'open-register'])
const store = useStore()
const router = useRouter()
const route = useRoute()
const drawer = ref(false)
const search = ref(route.query.q || '')
const isAuthenticated = computed(() => store.getters['accountStore/isAuthenticated'])
const user = computed(() => store.getters['accountStore/getUser'])
const menuItems = computed(() => [
  { name: 'home', label: '홈' },
  ...(isAuthenticated.value ? [{ name: 'history', label: '지난 회의 이력' }] : [])
])

const goHome = () => router.push({ name: 'home' })
const applySearch = () => router.push({ name: 'home', query: search.value ? { q: search.value } : {} })
const navigate = item => { drawer.value = false; router.push({ name: item.name }) }
const logout = async () => {
  await store.dispatch('accountStore/logout')
  drawer.value = false
  window.location.assign('/')
}
</script>

<style scoped>
.main-header { height: 70px; box-sizing: border-box; padding: 10px 22px; display: flex; align-items: center; justify-content: space-between; background: #fff; border-bottom: 1px solid #e5e9f0; }
.logo-button { border: 0; background: transparent; cursor: pointer; padding: 0; }
.ic-logo { display: block; width: 84px; height: 48px; background: url('../../../assets/images/ssafy-logo.png') center/contain no-repeat; }
.desktop-actions { flex: 1; display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.header-search { max-width: 430px; margin-right: auto; margin-left: 32px; }
.user-name { margin: 0 4px 0 10px; color: #526071; }
.mobile-nav { display: flex; flex-direction: column; gap: 10px; }
.mobile-nav .el-button { margin-left: 0; }
</style>
