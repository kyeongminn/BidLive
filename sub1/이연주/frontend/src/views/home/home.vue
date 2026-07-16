<template>
  <section class="page">
    <div class="page-heading">
      <div><h1>방 목록</h1><p>참여할 회의 방을 찾아보세요.</p></div>
      <el-select v-model="sort" aria-label="정렬" @change="loadRooms">
        <el-option label="최신순" value="latest" />
        <el-option label="이름순" value="name" />
      </el-select>
    </div>
    <div v-loading="loading" class="room-area">
      <div v-if="!loading && error" class="empty-state"><strong>방 목록을 불러오지 못했습니다.</strong><p>{{ error }}</p><el-button @click="loadRooms">다시 시도</el-button></div>
      <el-empty v-else-if="!loading && !rooms.length" description="조회된 방이 없습니다." />
      <ul v-else class="room-grid">
        <li v-for="room in rooms" :key="room.id || room.conferenceId" @click="openRoom(room)">
          <conference :title="room.title || room.name" :description="room.description || room.desc" :image-url="room.imageUrl || room.thumbnailUrl" :participant-count="room.participantCount" />
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Conference from './components/conference.vue'
import { requestConferences, unwrapList } from '../../common/api/conferenceAPI'

defineOptions({ name: 'HomeView' })

const route = useRoute()
const router = useRouter()
const rooms = ref([])
const loading = ref(false)
const error = ref('')
const sort = ref('latest')

const loadRooms = async () => {
  loading.value = true
  error.value = ''
  try {
    const { data } = await requestConferences({ keyword: route.query.q || undefined, sort: sort.value })
    rooms.value = unwrapList(data)
  } catch (e) {
    rooms.value = []
    error.value = e.response?.data?.message || '서버 연결 상태를 확인해 주세요.'
  } finally { loading.value = false }
}
const openRoom = room => router.push({ name: 'conference-detail', params: { conferenceId: room.id || room.conferenceId } })
watch(() => route.query.q, loadRooms)
onMounted(loadRooms)
</script>

<style scoped>
.page { max-width: 1280px; margin: 0 auto; }
.page-heading { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 24px; }
h1 { margin: 0 0 6px; font-size: 28px; } .page-heading p { margin: 0; color: #6e7988; }
.room-area { min-height: 360px; }
.room-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 20px; padding: 0; list-style: none; }
.room-grid li { cursor: pointer; min-width: 0; }
.empty-state { padding: 80px 20px; text-align: center; color: #596576; }.empty-state p { color: #8993a0; }
</style>
