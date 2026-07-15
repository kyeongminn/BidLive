<template>
  <div class="conference-detail" v-loading="state.loading">
    <div v-if="state.errorMessage" class="detail-message">{{ state.errorMessage }}</div>
    <div v-else-if="state.conference" class="detail-content">
      <h2>{{ state.conference.title }}</h2>
      <p class="detail-description">{{ state.conference.description }}</p>
      <dl class="detail-meta">
        <dt>시작 시간</dt>
        <dd>{{ state.conference.callStartTime || '-' }}</dd>
        <dt>종료 시간</dt>
        <dd>{{ state.conference.callEndTime || '-' }}</dd>
        <dt>진행 상태</dt>
        <dd>{{ state.conference.isActive ? '진행중' : '종료' }}</dd>
      </dl>
    </div>
  </div>
</template>
<style>
.conference-detail {
  min-height: 200px;
}
.detail-message {
  padding: 40px 0;
  text-align: center;
  color: #909399;
}
.detail-description {
  white-space: pre-wrap;
}
.detail-meta {
  margin-top: 20px;
}
.detail-meta dt {
  font-weight: bold;
}
.detail-meta dd {
  margin: 0 0 10px 0;
}
</style>
<script>
import { reactive, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { useRoute } from 'vue-router'
import { requestConference } from '../../common/api/conferenceAPI'

export default {
  name: 'conference-detail',

  setup () {
    const route = useRoute()
    const store = useStore()
    const state = reactive({
      conferenceId: '',
      conference: null,
      errorMessage: '',
      loading: true
    })

    // 페이지 진입시 불리는 훅 - 방 상세 정보 조회
    onMounted(async () => {
      state.conferenceId = route.params.conferenceId
      store.commit('menuStore/setMenuActiveMenuName', 'home')
      state.loading = true
      try {
        const response = await requestConference(state.conferenceId)
        state.conference = response.data
      } catch (error) {
        const status = error.response && error.response.status
        if (status === 404) {
          state.errorMessage = '존재하지 않는 방입니다.'
        } else if (status === 403 || status === 401) {
          state.errorMessage = '로그인이 필요합니다.'
        } else {
          state.errorMessage = '방 정보를 불러오지 못했습니다.'
        }
      } finally {
        state.loading = false
      }
    })

    // 페이지 이탈시 불리는 훅
    onUnmounted(() => {
      state.conferenceId = ''
      state.conference = null
    })

    return { state }
  }
}
</script>
