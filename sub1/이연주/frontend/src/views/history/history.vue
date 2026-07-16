<template>
  <section class="history-page">
    <h1>지난 회의 이력</h1><p class="subtitle">내가 참여했던 회의를 확인할 수 있습니다.</p>
    <div v-loading="loading" class="history-content">
      <div v-if="error" class="state-box"><p>{{ error }}</p><el-button @click="load">다시 시도</el-button></div>
      <el-empty v-else-if="!loading && !histories.length" description="지난 회의 이력이 없습니다." />
      <el-timeline v-else>
        <el-timeline-item v-for="item in histories" :key="item.id || item.historyId" :timestamp="formatDate(item.endedAt || item.createdAt || item.date)" placement="top">
          <el-card shadow="never"><h3>{{ item.title || item.conferenceName || item.name || '회의' }}</h3><p v-if="item.description">{{ item.description }}</p></el-card>
        </el-timeline-item>
      </el-timeline>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { requestHistories, unwrapList } from '../../common/api/conferenceAPI'
defineOptions({ name: 'HistoryView' })
const histories = ref([]); const loading = ref(false); const error = ref('')
const load = async () => { loading.value = true; error.value = ''; try { histories.value = unwrapList((await requestHistories()).data) } catch (e) { error.value = e.response?.data?.message || '회의 이력을 불러오지 못했습니다.' } finally { loading.value = false } }
const formatDate = value => value ? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : ''
onMounted(load)
</script>

<style scoped>
.history-page { max-width: 900px; margin: auto; }.history-page h1 { margin-bottom: 6px; }.subtitle { margin-top: 0; color: #748091; }.history-content { min-height: 340px; margin-top: 30px; }.el-card h3 { margin: 0 0 6px; }.el-card p { margin: 0; color: #6c7785; }.state-box { padding: 80px 20px; text-align: center; }
</style>
