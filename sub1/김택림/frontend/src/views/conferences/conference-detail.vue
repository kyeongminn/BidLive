<template>
  {{ $route.params.conferenceId + '번 방 상세 보기 페이지' }}
</template>

<script>
import { onMounted, onUnmounted, reactive } from 'vue'
import { useRoute } from 'vue-router'
import { useStore } from 'vuex'

export default {
  name: 'ConferenceDetail',
  setup() {
    const route = useRoute()
    const store = useStore()
    const state = reactive({ conferenceId: '' })
    onMounted(() => {
      state.conferenceId = route.params.conferenceId
      store.commit('menuStore/setMenuActiveMenuName', 'home')
    })
    onUnmounted(() => { state.conferenceId = '' })
    return { state }
  }
}
</script>
