<script setup>
defineProps({
  conference: {
    type: Object,
    required: true
  },
  active: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <button class="conference-card" :class="{ active }">
    <span class="card-topline">
      <span class="category">{{ conference.category }}</span>
      <span class="status">{{ conference.status }}</span>
    </span>
    <strong>{{ conference.title }}</strong>
    <span class="summary">{{ conference.summary }}</span>
    <span class="card-meta">
      <span>{{ conference.date }} {{ conference.time }}</span>
      <span>{{ conference.attendees }}/{{ conference.capacity }}명</span>
    </span>
  </button>
</template>
