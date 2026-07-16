<template>
  <section v-loading="loading" class="detail-page">
    <el-button text @click="router.back()">← 목록으로</el-button>
    <div v-if="error" class="state-box"><h2>방 정보를 불러오지 못했습니다.</h2><p>{{ error }}</p><el-button @click="load">다시 시도</el-button></div>
    <article v-else-if="room" class="detail-card">
      <div class="detail-image" :style="room.imageUrl ? { backgroundImage: `url(${room.imageUrl})` } : {}" />
      <div><h1>{{ room.title || room.name || '이름 없는 방' }}</h1><p>{{ room.description || room.desc || '방에 대한 설명이 없습니다.' }}</p>
        <dl><template v-if="room.ownerName"><dt>방장</dt><dd>{{ room.ownerName }}</dd></template><template v-if="room.participantCount != null"><dt>참여자</dt><dd>{{ room.participantCount }}명</dd></template></dl>
        <el-button v-if="isAuthenticated" type="primary">회의 참여</el-button><p v-else class="login-guide">회의에 참여하려면 로그인해 주세요.</p>
      </div>
    </article>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'
import { requestConference } from '../../common/api/conferenceAPI'
const route = useRoute(); const router = useRouter(); const store = useStore()
const room = ref(null); const loading = ref(false); const error = ref('')
const isAuthenticated = computed(() => store.getters['accountStore/isAuthenticated'])
const load = async () => { loading.value = true; error.value = ''; try { room.value = (await requestConference(route.params.conferenceId)).data } catch (e) { error.value = e.response?.data?.message || '서버 연결 상태를 확인해 주세요.' } finally { loading.value = false } }
onMounted(load)
</script>

<style scoped>
.detail-page { max-width: 1000px; min-height: 420px; margin: auto; }.detail-card { margin-top: 18px; padding: 28px; display: grid; grid-template-columns: minmax(280px, 42%) 1fr; gap: 34px; background: white; border: 1px solid #e2e7ee; border-radius: 14px; }.detail-image { min-height: 300px; border-radius: 10px; background: #edf1f6 url('../../assets/images/placeholder.png') center/cover no-repeat; }.detail-card h1 { margin-top: 4px; }.detail-card p { color: #657181; line-height: 1.7; }dl { display: grid; grid-template-columns: 65px 1fr; }dt { color: #8a94a2; }dd { margin: 0 0 12px; }.state-box { padding: 100px 20px; text-align: center; }.login-guide { font-size: 14px; }@media(max-width:760px){.detail-card{grid-template-columns:1fr}.detail-image{min-height:220px}}
</style>
