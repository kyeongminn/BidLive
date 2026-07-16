<template>
  <article class="conference-card">
    <div class="image" :style="imageUrl ? { backgroundImage: `url(${imageUrl})` } : {}" />
    <div class="content">
      <h3>{{ title || '이름 없는 방' }}</h3>
      <p>{{ description || '방에 대한 설명이 없습니다.' }}</p>
      <span v-if="participantCount != null">참여자 {{ participantCount }}명</span>
    </div>
  </article>
</template>

<script setup>
defineOptions({ name: 'ConferenceCard' })
defineProps({ title: String, description: String, imageUrl: String, participantCount: Number })
</script>

<style scoped>
.conference-card { height: 100%; overflow: hidden; background: white; border: 1px solid #e2e7ee; border-radius: 12px; box-shadow: 0 4px 14px rgba(33, 52, 74, .06); transition: transform .15s, box-shadow .15s; }
.conference-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(33, 52, 74, .12); }
.image { height: 170px; background: #edf1f6 url('../../../assets/images/placeholder.png') center/cover no-repeat; }
.content { padding: 16px; }
h3 { margin: 0 0 8px; font-size: 18px; }
p { height: 42px; margin: 0 0 12px; color: #6a7584; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
span { color: #8a94a2; font-size: 13px; }
</style>
