<template>
  <div class="home-page" v-loading="state.loading">
    <div class="list-toolbar">
      <input
        type="text"
        class="search-input"
        placeholder="방 제목 또는 설명 검색"
        v-model="state.keyword" />
      <select class="sort-select" v-model="state.sortBy">
        <option value="latest">최신순</option>
        <option value="title">제목순</option>
        <option value="participants">참여자순</option>
      </select>
    </div>
    <el-scrollbar class="infinite-list" @scroll="handleScroll">
      <ul class="infinite-list-content">
        <li
          v-for="conf in state.visibleConferences"
          :key="conf.id"
          class="infinite-list-item"
          @click="clickConference(conf.id)">
          <conference :conference="conf" />
        </li>
      </ul>
      <div v-if="!state.loading && state.visibleConferences.length === 0" class="empty-result">
        검색 결과가 없습니다.
      </div>
    </el-scrollbar>
  </div>
</template>
<style>
.home-page {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.list-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
}

.list-toolbar .search-input {
  flex: 1;
  max-width: 300px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  outline: none;
}

.list-toolbar .sort-select {
  height: 36px;
  padding: 0 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background-color: white;
  cursor: pointer;
}

.empty-result {
  padding: 40px 0;
  text-align: center;
  color: #909399;
}

.infinite-list {
  flex: 1;
}

.infinite-list-content {
  padding: 4px;
  margin: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 24px;
}

.infinite-list .infinite-list-item {
  cursor: pointer;
}
</style>
<script>
import Conference from './components/conference'
import { reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { conferences } from '@/common/mock/conferences'

const PAGE_SIZE = 8

export default {
  name: 'Home',

  components: {
    Conference
  },

  setup () {
    const router = useRouter()

    const state = reactive({
      loading: false,
      keyword: '',
      sortBy: 'latest',
      count: PAGE_SIZE,
      filteredConferences: computed(() => {
        const keyword = state.keyword.trim().toLowerCase()
        let result = conferences.filter(item =>
          !keyword ||
          item.title.toLowerCase().includes(keyword) ||
          item.description.toLowerCase().includes(keyword)
        )
        result = [...result].sort((a, b) => {
          if (state.sortBy === 'title') {
            return a.title.localeCompare(b.title)
          }
          if (state.sortBy === 'participants') {
            return b.participantCount - a.participantCount
          }
          return b.callStartTime.localeCompare(a.callStartTime)
        })
        return result
      }),
      visibleConferences: computed(() => state.filteredConferences.slice(0, state.count))
    })

    onMounted(() => {
      state.loading = true
      setTimeout(() => {
        state.loading = false
      }, 400)
    })

    const load = function () {
      if (state.count < state.filteredConferences.length) {
        state.count += PAGE_SIZE
      }
    }

    // el-scrollbar의 infinite scroll을 위한 핸들러
    const handleScroll = function ({ scrollTop, scrollHeight, clientHeight }) {
      // 스크롤이 하단 근처에 도달했을 때 load 함수 호출
      if (scrollTop + clientHeight >= scrollHeight - 10) {
        load()
      }
    }

    const clickConference = function (id) {
      router.push({
        name: 'conference-detail',
        params: {
          conferenceId: id
        }
      })
    }

    return { state, load, handleScroll, clickConference }
  }
}
</script>
