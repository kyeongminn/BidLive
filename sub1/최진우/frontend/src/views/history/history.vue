<template>
  <div v-loading="state.loading" class="history">
    <h2 class="history-title">지난 회의 이력</h2>

    <table v-if="state.histories.length" class="history-table">
      <thead>
        <tr>
          <th>회의방</th>
          <th>카테고리</th>
          <th>참여 일시</th>
          <th>퇴장 일시</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="history in state.histories" :key="history.id">
          <td>{{ history.conferenceTitle }}</td>
          <td>{{ history.categoryName || '-' }}</td>
          <td>{{ formatDateTime(history.joinedAt) }}</td>
          <td>{{ formatDateTime(history.leftAt) }}</td>
        </tr>
      </tbody>
    </table>

    <p v-else-if="!state.loading" class="empty-message">참여한 회의 이력이 없습니다.</p>
  </div>
</template>

<style>
.history {
  min-height: 200px;
}
.history .history-title {
  margin-top: 0;
}
.history-table {
  width: 100%;
  border-collapse: collapse;
  background-color: white;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  overflow: hidden;
}
.history-table th,
.history-table td {
  padding: 12px 16px;
  text-align: left;
  border-bottom: 1px solid #ebeef5;
}
.history-table th {
  background-color: #f5f7fa;
  color: #909399;
  font-weight: 500;
}
.history-table tbody tr:last-child td {
  border-bottom: none;
}
</style>

<script>
import { reactive, onMounted } from 'vue'
import { useStore } from 'vuex'
import { requestHistories } from '@/common/api/historyAPI'
import { formatDateTime } from '@/common/util'

export default {
  name: 'History',

  setup () {
    const store = useStore()

    const state = reactive({
      histories: [],
      loading: false
    })

    // 페이지 진입 시 불리는 훅
    onMounted(async () => {
      store.commit('menuStore/setMenuActiveMenuName', 'history')

      state.loading = true
      try {
        const response = await requestHistories()
        state.histories = response.data.histories || []
      } catch (e) {
        // 401/403 은 공용 axios 인터셉터가 처리한다.
        state.histories = []
      } finally {
        state.loading = false
      }
    })

    return { state, formatDateTime }
  }
}
</script>
