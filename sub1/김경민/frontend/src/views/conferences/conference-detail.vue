<template>
  <div class="conference-detail" v-loading="state.loading">
    <template v-if="state.conference">
      <div class="detail-card">
        <div class="detail-image"></div>
        <div class="detail-content">
          <div class="detail-title-row">
            <h2 class="detail-title">{{ state.conference.title }}</h2>
            <span class="badge" :class="{ active: state.conference.isActive }">
              {{ state.conference.isActive ? '진행 중' : '종료' }}
            </span>
          </div>
          <div class="detail-meta">
            <span class="category">{{ state.conference.categoryName }}</span>
            <span>방장 {{ state.conference.ownerName }}</span>
            <span>참여자 {{ state.conference.participantCount }}명</span>
            <span>시작 {{ state.conference.callStartTime }}</span>
          </div>
          <p class="detail-description">{{ state.conference.description }}</p>
        </div>
      </div>

      <div class="history-section">
        <h3>지난 회의 이력</h3>
        <ul v-if="state.histories.length > 0" class="history-list">
          <li v-for="item in state.histories" :key="item.id" class="history-item">
            <span class="history-time">{{ item.callStartTime }} ~ {{ item.callEndTime }}</span>
            <span class="history-participants">참여자 {{ item.participantCount }}명</span>
          </li>
        </ul>
        <div v-else class="history-empty">지난 회의 이력이 없습니다.</div>
      </div>
    </template>
    <div v-else-if="!state.loading" class="not-found">
      존재하지 않는 방입니다.
    </div>
  </div>
</template>
<style>
.conference-detail {
  height: 100%;
}
.conference-detail .detail-card {
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
  background-color: white;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}
.conference-detail .detail-image {
  width: 100%;
  height: 240px;
  background-image: url('../../assets/images/placeholder.png');
  background-size: cover;
  background-position: center;
}
.conference-detail .detail-content {
  padding: 20px;
}
.conference-detail .detail-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.conference-detail .detail-title {
  margin: 0;
}
.conference-detail .badge {
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  background-color: #f0f0f0;
  color: #909399;
}
.conference-detail .badge.active {
  background-color: #f0f9eb;
  color: #67c23a;
}
.conference-detail .detail-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 10px;
  font-size: 13px;
  color: #909399;
}
.conference-detail .detail-meta .category {
  padding: 1px 8px;
  border-radius: 10px;
  background-color: #ecf5ff;
  color: #409eff;
}
.conference-detail .detail-description {
  margin-top: 15px;
  line-height: 1.6;
}
.conference-detail .history-section {
  margin-top: 25px;
}
.conference-detail .history-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.conference-detail .history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 15px;
  border: 1px solid #ddd;
  border-radius: 8px;
  background-color: white;
  margin-bottom: 8px;
}
.conference-detail .history-item .history-participants {
  color: #909399;
  font-size: 13px;
}
.conference-detail .history-empty,
.conference-detail .not-found {
  padding: 30px 0;
  text-align: center;
  color: #909399;
}
</style>
<script>
import { reactive, onMounted, onUnmounted } from 'vue'
import { useStore } from 'vuex'
import { useRoute } from 'vue-router'
import { getConferenceById, getHistoriesByConferenceId } from '@/common/mock/conferences'

export default {
  name: 'conference-detail',

  setup () {
    const route = useRoute()
    const store = useStore()
    const state = reactive({
      conferenceId: '',
      conference: null,
      histories: [],
      loading: false
    })

    // 페이지 진입시 불리는 훅
    onMounted(() => {
      state.conferenceId = route.params.conferenceId
      store.commit('menuStore/setMenuActiveMenuName', 'home')

      state.loading = true
      setTimeout(() => {
        state.conference = getConferenceById(state.conferenceId) || null
        state.histories = getHistoriesByConferenceId(state.conferenceId)
        state.loading = false
      }, 400)
    })

    // 페이지 이탈시 불리는 훅
    onUnmounted(() => {
      state.conferenceId = ''
    })

    return { state }
  }
}
</script>
