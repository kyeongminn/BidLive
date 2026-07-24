<script setup lang="ts">
// 전역 헤더 (FE1 앱셸). 와이어프레임 <header> 블록 대응 — 로고·nav·지갑 칩·인증 토글.
// 로그인 상태(h-in)/비로그인(h-out)으로 우측 영역이 통째로 교체된다.
// 지갑 금액·아바타는 틀 단계의 자리표시다 — PNT 연동은 후속.
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <header class="border-line bg-cream sticky top-0 z-40 flex h-15 items-center gap-6 border-b px-6">
    <RouterLink to="/" class="text-ink text-lg font-bold">
      Bid<span class="text-terra">Live</span>
    </RouterLink>

    <!-- 와이어프레임 nav의 '진행 콘솔'·'낙찰 결과'는 방 단위 경로(/rooms/:id/...)라
         전역 nav에 둘 수 없다. 해당 화면은 방 안에서 진입한다. -->
    <nav class="text-dim flex items-center gap-5 text-sm">
      <RouterLink to="/" class="hover:text-ink">홈</RouterLink>
      <RouterLink to="/rooms" class="hover:text-ink">라이브</RouterLink>
      <RouterLink to="/rooms/new" class="hover:text-ink">방 개설</RouterLink>
      <RouterLink to="/me" class="hover:text-ink">마이페이지</RouterLink>
    </nav>

    <div class="flex-1"></div>

    <div v-if="auth.isLoggedIn" class="flex items-center gap-3">
      <RouterLink
        to="/wallet/charge"
        title="충전하기"
        class="border-line bg-surface text-ink flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs tabular-nums"
      >
        <span class="text-faint">거래</span><b>128,000P</b
        ><span class="text-terra font-bold">+</span>
      </RouterLink>
      <div
        class="border-line bg-surface text-ink flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs tabular-nums"
      >
        <span class="text-faint">베팅</span><b>2,400BP</b>
      </div>
      <RouterLink
        to="/me"
        title="마이페이지"
        class="bg-slate text-on-dark flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold"
      >
        준
      </RouterLink>
    </div>

    <div v-else class="flex items-center gap-2">
      <RouterLink
        to="/login"
        class="border-line text-ink rounded-full border px-4 py-2 text-sm font-medium"
      >
        로그인
      </RouterLink>
      <RouterLink
        to="/signup"
        class="bg-terra text-on-dark rounded-full px-4 py-2 text-sm font-semibold"
      >
        회원가입
      </RouterLink>
    </div>
  </header>
</template>
