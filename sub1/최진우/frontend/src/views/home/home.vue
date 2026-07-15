<template>
  <div class="home">
    <div class="home-toolbar">
      <div class="home-summary">
        <span v-if="state.keyword">'{{ state.keyword }}' 검색 결과 {{ state.totalCount }}건</span>
        <span v-else>전체 방 {{ state.totalCount }}건</span>
      </div>
      <div class="home-sort">
        <label for="home-sort-select">정렬</label>
        <select id="home-sort-select" v-model="state.sort">
          <option value="latest">최신순</option>
          <option value="oldest">오래된순</option>
          <option value="title">제목순</option>
        </select>
      </div>
    </div>

    <div v-loading="state.loading" class="home-list-wrapper">
      <ul v-if="state.conferences.length" class="conference-list">
        <li
          v-for="conference in state.conferences"
          :key="conference.id"
          class="conference-list-item"
          @click="clickConference(conference.id)">
          <conference
            :title="conference.title"
            :desc="conference.description"
            :category-name="conference.categoryName"
            :host-name="conference.hostName"
            :status="conference.status" />
        </li>
      </ul>
      <p v-else-if="!state.loading" class="empty-message">조회된 방이 없습니다.</p>
    </div>
  </div>
</template>

<style>
.home-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.home-toolbar .home-sort select {
  margin-left: 8px;
  padding: 6px 10px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}

.home-list-wrapper {
  min-height: 200px;
}

.conference-list {
  padding-left: 0;
  margin: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.conference-list .conference-list-item {
  cursor: pointer;
}

.empty-message {
  text-align: center;
  color: #909399;
  padding: 60px 0;
}
</style>

<script>
import Conference from './components/conference'
import { reactive, computed, watch, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'

export default {
  name: 'Home',

  components: {
    Conference
  },

  setup () {
    const router = useRouter()
    const store = useStore()

    const state = reactive({
      conferences: computed(() => store.getters['conferenceStore/getConferences']),
      totalCount: computed(() => store.getters['conferenceStore/getTotalCount']),
      keyword: computed(() => store.getters['conferenceStore/getKeyword']),
      loading: computed(() => store.getters['conferenceStore/isLoading']),
      sort: computed({
        get: () => store.getters['conferenceStore/getSort'],
        set: value => store.commit('conferenceStore/setSort', value)
      })
    })

    const fetchConferences = () => store.dispatch('conferenceStore/fetchConferences')

    onMounted(() => {
      store.commit('menuStore/setMenuActiveMenuName', 'home')
      fetchConferences()
    })

    // 정렬 조건이 바뀌면 다시 조회한다. (검색어는 헤더에서 엔터/아이콘 클릭 시 조회)
    watch(() => state.sort, fetchConferences)

    const clickConference = function (id) {
      // 방 상세 정보는 로그인이 필요하다. (라우터 가드가 막기 전에 안내한다)
      if (!store.getters['accountStore/isLoggedIn']) {
        ElMessageBox.alert('로그인이 필요한 기능입니다.', '알림', { confirmButtonText: '확인' })
        return
      }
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
