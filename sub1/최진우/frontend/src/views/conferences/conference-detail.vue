<template>
  <div v-loading="state.loading" class="conference-detail">
    <template v-if="state.conference">
      <div class="detail-header">
        <h2>{{ state.conference.title }}</h2>
        <span class="status-badge" :class="state.conference.status === 'OPEN' ? 'open' : 'closed'">
          {{ state.conference.status === 'OPEN' ? '진행중' : '종료' }}
        </span>
      </div>

      <dl class="detail-info">
        <div>
          <dt>카테고리</dt>
          <dd>{{ state.conference.categoryName || '-' }}</dd>
        </div>
        <div>
          <dt>방장</dt>
          <dd>{{ state.conference.hostName || state.conference.hostUserId || '-' }}</dd>
        </div>
        <div>
          <dt>최대 인원</dt>
          <dd>{{ state.conference.maxParticipants }}명</dd>
        </div>
        <div>
          <dt>생성 일시</dt>
          <dd>{{ formatDateTime(state.conference.createdAt) }}</dd>
        </div>
      </dl>

      <div class="detail-description">
        <h3>설명</h3>
        <p>{{ state.conference.description || '등록된 설명이 없습니다.' }}</p>
      </div>
    </template>

    <p v-else-if="!state.loading" class="empty-message">회의방 정보를 불러올 수 없습니다.</p>
  </div>
</template>

<style>
.conference-detail {
  min-height: 200px;
}
.conference-detail .detail-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.conference-detail .detail-header h2 {
  margin: 0;
}
.conference-detail .status-badge {
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  color: white;
}
.conference-detail .status-badge.open {
  background-color: #67c23a;
}
.conference-detail .status-badge.closed {
  background-color: #909399;
}
.conference-detail .detail-info {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  margin: 24px 0;
  padding: 16px;
  background-color: #f5f5f5;
  border-radius: 8px;
}
.conference-detail .detail-info dt {
  font-size: 12px;
  color: #909399;
  margin-bottom: 4px;
}
.conference-detail .detail-info dd {
  margin: 0;
  font-weight: 500;
}
.conference-detail .detail-description p {
  color: #606266;
  line-height: 1.6;
}
</style>

<script>
import { reactive, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRoute } from 'vue-router'
import { requestConferenceDetail } from '@/common/api/conferenceAPI'
import { formatDateTime } from '@/common/util'

export default {
  name: 'conference-detail',

  setup () {
    const route = useRoute()
    const store = useStore()

    const state = reactive({
      conference: null,
      loading: false
    })

    // 페이지 진입시 불리는 훅
    onMounted(async () => {
      store.commit('menuStore/setMenuActiveMenuName', 'home')

      state.loading = true
      try {
        const response = await requestConferenceDetail(route.params.conferenceId)
        state.conference = response.data.conference
      } catch (e) {
        // 401/403 은 공용 axios 인터셉터가 처리한다.
        state.conference = null
      } finally {
        state.loading = false
      }
    })

    return { state, formatDateTime }
  }
}
</script>
