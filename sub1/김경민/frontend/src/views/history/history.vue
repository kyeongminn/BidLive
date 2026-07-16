<template>
  <div class="history-page" v-loading="state.loading">
    <h2 class="page-title">지난 회의 이력</h2>
    <template v-if="state.isLoggedIn">
      <table v-if="state.histories.length > 0" class="history-table">
        <thead>
          <tr>
            <th>회의명</th>
            <th>분류</th>
            <th>시작 시간</th>
            <th>종료 시간</th>
            <th>참여자</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in state.histories" :key="item.id" @click="clickHistory(item)">
            <td>{{ item.title }}</td>
            <td>{{ item.categoryName }}</td>
            <td>{{ item.callStartTime }}</td>
            <td>{{ item.callEndTime }}</td>
            <td>{{ item.participantCount }}명</td>
          </tr>
        </tbody>
      </table>
      <div v-else-if="!state.loading" class="empty">지난 회의 이력이 없습니다.</div>
    </template>
    <div v-else class="empty">로그인이 필요한 페이지입니다.</div>
  </div>
</template>

<style>
.history-page {
  height: 100%;
}
.history-page .page-title {
  margin-top: 0;
}
.history-table {
  width: 100%;
  border-collapse: collapse;
  background-color: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
}
.history-table th,
.history-table td {
  padding: 12px 15px;
  text-align: left;
  border-bottom: 1px solid #eee;
}
.history-table thead th {
  background-color: #f5f5f5;
}
.history-table tbody tr {
  cursor: pointer;
}
.history-table tbody tr:hover {
  background-color: #ecf5ff;
}
.history-page .empty {
  padding: 40px 0;
  text-align: center;
  color: #909399;
}
</style>

<script>
import { reactive, computed, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import { histories } from '@/common/mock/conferences'

export default {
  name: 'History',
  setup () {
    const store = useStore()
    const router = useRouter()

    const state = reactive({
      loading: false,
      histories: [],
      isLoggedIn: computed(() => store.getters['accountStore/isLoggedIn'])
    })

    // 페이지 진입 시 불리는 훅
    onMounted(() => {
      store.commit('menuStore/setMenuActiveMenuName', 'history')

      if (state.isLoggedIn) {
        state.loading = true
        setTimeout(() => {
          state.histories = histories
          state.loading = false
        }, 400)
      }
    })

    const clickHistory = (item) => {
      router.push({
        name: 'conference-detail',
        params: {
          conferenceId: item.conferenceId
        }
      })
    }

    return { state, clickHistory }
  }
}
</script>
