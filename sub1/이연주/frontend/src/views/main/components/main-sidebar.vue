<template>
  <nav class="main-sidebar">
    <button v-for="item in items" :key="item.name" :class="{ active: route.name === item.name || (item.name === 'home' && route.name === 'conference-detail') }" @click="router.push({ name: item.name })">
      {{ item.label }}
    </button>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
const store = useStore()
const route = useRoute()
const router = useRouter()
const items = computed(() => [
  { name: 'home', label: '홈' },
  ...(store.getters['accountStore/isAuthenticated'] ? [{ name: 'history', label: '지난 회의 이력' }] : [])
])
</script>

<style scoped>
.main-sidebar { height: 100%; box-sizing: border-box; padding: 22px 14px; background: #fff; border-right: 1px solid #e5e9f0; }
.main-sidebar button { width: 100%; padding: 13px 16px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: pointer; color: #465365; font: inherit; }
.main-sidebar button.active { color: #1677ff; background: #edf5ff; font-weight: 600; }
</style>
