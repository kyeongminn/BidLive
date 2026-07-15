<template>
  <div class="container" v-loading="state.loading">
    <ul v-if="state.histories.length" class="history-list">
      <li v-for="item in state.histories" :key="item.id" class="history-item">
        <span class="history-action">{{ actionLabel(item.action) }}</span>
        <span class="history-title">{{ item.conferenceTitle || '삭제된 방' }}</span>
        <span class="history-time">{{ item.insertedTime }}</span>
      </li>
    </ul>
    <div v-else-if="!state.loading" class="empty-message">지난 회의 이력이 없습니다.</div>
  </div>
</template>

<style>
.container {
  min-height: 200px;
  padding: 20px;
  background-color: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}
.history-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.history-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #ddd;
}
.history-item:last-child {
  border-bottom: none;
}
.history-action {
  font-weight: bold;
  color: #409eff;
  min-width: 50px;
}
.history-title {
  flex: 1;
}
.history-time {
  color: #909399;
  font-size: 13px;
}
.empty-message {
  padding: 20px 0;
  text-align: center;
  color: #909399;
}
</style>

<script>
import { reactive, onMounted } from 'vue'
import { useStore } from 'vuex'
import { requestHistories } from '../../common/api/conferenceAPI'

const ACTION_LABELS = {
  CREATE: '생성',
  JOIN: '입장',
  EXIT: '퇴장'
}

export default {
  name: 'History',
  setup () {
    const store = useStore()

    const state = reactive({
      histories: [],
      loading: true
    })

    const actionLabel = (action) => ACTION_LABELS[action] || action

    // 페이지 진입 시 불리는 훅 - 지난 회의 이력 조회
    onMounted(async () => {
      store.commit('menuStore/setMenuActiveMenuName', 'history')
      state.loading = true
      try {
        const response = await requestHistories()
        state.histories = response.data
      } catch (error) {
        state.histories = []
      } finally {
        state.loading = false
      }
    })

    return { state, actionLabel }
  }
}
</script>
