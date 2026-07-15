<template>
  <div class="home-wrapper">
    <div class="list-toolbar">
      <select v-model="state.sort" class="sort-select">
        <option value="latest">최신순</option>
        <option value="oldest">오래된순</option>
      </select>
    </div>
    <el-scrollbar v-loading="state.loading" class="infinite-list">
      <ul v-if="state.conferences.length" class="infinite-list-content">
        <li
          v-for="item in state.conferences"
          :key="item.id"
          @click="clickConference(item.id)"
          class="infinite-list-item"
        >
          <conference :title="item.title" :desc="item.description" />
        </li>
      </ul>
      <div v-else-if="!state.loading" class="empty-message">검색 결과가 없습니다.</div>
    </el-scrollbar>
  </div>
</template>
<style>
.home-wrapper {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.list-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 10px;
}

.sort-select {
  padding: 6px 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
}

.infinite-list {
  height: calc(100% - 35px);
}

.infinite-list-content {
  padding-left: 0;
  margin: 0;
  list-style: none;
}

.empty-message {
  padding: 40px 0;
  text-align: center;
  color: #909399;
}

@media (min-width: 701px) and (max-width: 1269px) {
  .infinite-list {
    min-width: 700px;
  }
}

@media (min-width: 1270px) {
  .infinite-list {
    min-width: 1021px;
  }
}

.infinite-list .infinite-list-item {
  min-width: 335px;
  max-width: 25%;
  display: inline-block;
  cursor: pointer;
}
</style>
<script>
import Conference from './components/conference'
import { reactive, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { requestConferences } from '../../common/api/conferenceAPI'

export default {
  name: 'Home',

  components: {
    Conference
  },

  setup () {
    const router = useRouter()
    const store = useStore()

    const state = reactive({
      conferences: [],
      loading: true,
      sort: 'latest'
    })

    const searchKeyword = computed(() => store.getters['conferenceStore/getSearchKeyword'])

    // 방 목록 조회 - 검색어/정렬 조건에 따라 조회, 조회 중 로딩 스피너 표시
    const loadConferences = async () => {
      state.loading = true
      try {
        const response = await requestConferences({ title: searchKeyword.value, sort: state.sort })
        state.conferences = response.data
      } catch (error) {
        state.conferences = []
      } finally {
        state.loading = false
      }
    }

    onMounted(loadConferences)
    watch(searchKeyword, loadConferences)
    watch(() => state.sort, loadConferences)

    const clickConference = function (id) {
      router.push({
        name: 'conference-detail',
        params: {
          conferenceId: id
        }
      })
    }

    return { state, clickConference }
  }
}
</script>
