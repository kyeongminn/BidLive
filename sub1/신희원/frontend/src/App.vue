<script setup>
import { computed, ref } from 'vue'
import ConferenceCard from './components/ConferenceCard.vue'
import { conferences } from './data/conferences'

const keyword = ref('')
const selectedCategory = ref('전체')
const selectedConferenceId = ref(conferences[0].id)
const joinedIds = ref(new Set())
const showAccountPanel = ref(false)

const categories = computed(() => ['전체', ...new Set(conferences.map((item) => item.category))])

const filteredConferences = computed(() => {
  const normalized = keyword.value.trim().toLowerCase()
  return conferences.filter((item) => {
    const matchesCategory = selectedCategory.value === '전체' || item.category === selectedCategory.value
    const matchesKeyword = !normalized || `${item.title} ${item.host} ${item.summary}`.toLowerCase().includes(normalized)
    return matchesCategory && matchesKeyword
  })
})

const selectedConference = computed(() => {
  return conferences.find((item) => item.id === selectedConferenceId.value) || filteredConferences.value[0] || conferences[0]
})

const joinConference = () => {
  const next = new Set(joinedIds.value)
  next.add(selectedConference.value.id)
  joinedIds.value = next
}
</script>

<template>
  <div class="app-shell">
    <aside class="desktop-nav">
      <div class="brand-mark">MF</div>
      <nav>
        <a class="nav-item active" href="#meetings">회의</a>
        <a class="nav-item" href="#history">이력</a>
        <a class="nav-item" href="#profile">내 정보</a>
      </nav>
    </aside>

    <main class="workspace">
      <header class="topbar">
        <div>
          <p class="eyebrow">SSAFY Web Mobile</p>
          <h1>MeetFlow</h1>
        </div>
        <button class="profile-button" @click="showAccountPanel = !showAccountPanel">
          <span class="avatar">신</span>
          <span class="profile-text">신희원</span>
        </button>
      </header>

      <section class="command-row" id="meetings">
        <label class="search-box">
          <span>검색</span>
          <input v-model="keyword" type="search" placeholder="회의명, 진행자, 설명" />
        </label>
        <div class="category-tabs" aria-label="카테고리">
          <button
            v-for="category in categories"
            :key="category"
            :class="{ active: selectedCategory === category }"
            @click="selectedCategory = category"
          >
            {{ category }}
          </button>
        </div>
      </section>

      <section class="content-grid">
        <div class="meeting-list">
          <div class="section-heading">
            <h2>예정된 회의</h2>
            <span>{{ filteredConferences.length }}개</span>
          </div>
          <div class="cards">
            <ConferenceCard
              v-for="conference in filteredConferences"
              :key="conference.id"
              :conference="conference"
              :active="conference.id === selectedConference.id"
              @click="selectedConferenceId = conference.id"
            />
            <p v-if="filteredConferences.length === 0" class="empty-state">조건에 맞는 회의가 없습니다.</p>
          </div>
        </div>

        <aside class="detail-panel">
          <span class="panel-label">{{ selectedConference.category }}</span>
          <h2>{{ selectedConference.title }}</h2>
          <p>{{ selectedConference.summary }}</p>
          <dl class="detail-list">
            <div>
              <dt>진행자</dt>
              <dd>{{ selectedConference.host }}</dd>
            </div>
            <div>
              <dt>일정</dt>
              <dd>{{ selectedConference.date }} {{ selectedConference.time }}</dd>
            </div>
            <div>
              <dt>참여 인원</dt>
              <dd>{{ selectedConference.attendees }} / {{ selectedConference.capacity }}</dd>
            </div>
          </dl>
          <button
            class="join-button"
            :disabled="selectedConference.status === '마감' || joinedIds.has(selectedConference.id)"
            @click="joinConference"
          >
            {{ joinedIds.has(selectedConference.id) ? '참여 신청 완료' : selectedConference.status === '마감' ? '정원 마감' : '참여 신청' }}
          </button>
        </aside>
      </section>
    </main>

    <aside v-if="showAccountPanel" class="account-panel">
      <h2>내 정보</h2>
      <p>신희원</p>
      <span>Frontend Track</span>
      <button @click="showAccountPanel = false">닫기</button>
    </aside>

    <nav class="mobile-nav">
      <a class="active" href="#meetings">회의</a>
      <a href="#history">이력</a>
      <a href="#profile">내 정보</a>
    </nav>
  </div>
</template>
