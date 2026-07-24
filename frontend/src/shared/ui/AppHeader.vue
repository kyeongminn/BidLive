<script setup lang="ts">
// 전역 헤더 (FE1 앱셸). 와이어프레임 <header> 블록 대응 — 로고·nav·지갑 칩·인증 토글.
// 로그인 상태(h-in)/비로그인(h-out)으로 우측 영역이 통째로 교체된다.
// 지갑 금액은 아직 틀 단계의 자리표시다 — PNT 연동은 후속.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

// `member.nickname`은 nullable이다(온보딩 미완료). 그 상태는 가드가 /onboarding에 붙잡아
// 헤더가 보이지 않지만, 방어적으로 물음표를 둔다.
const avatarInitial = computed(() => auth.user?.nickname?.[0] ?? '?')
</script>

<template>
  <header
    class="border-line bg-cream sticky top-0 z-40 flex h-[var(--header-h)] items-center gap-6 border-b px-6"
  >
    <RouterLink to="/" class="text-ink text-lg font-bold">
      Bid<span class="text-terra">Live</span>
    </RouterLink>

    <!-- 와이어프레임 nav의 '진행 콘솔'·'낙찰 결과'는 방 단위 경로(/rooms/:id/...)라
         전역 nav에 둘 수 없다. 해당 화면은 방 안에서 진입한다. -->
    <nav class="text-dim flex items-center gap-5 text-sm">
      <RouterLink to="/" class="hover:text-ink">홈</RouterLink>
      <RouterLink to="/rooms" class="hover:text-ink">라이브</RouterLink>
      <!-- F4: 방 개설·마이페이지는 로그인 세션 전용 화면 — 비로그인 nav에서는 숨긴다 (와이어프레임 420-422행) -->
      <RouterLink v-if="auth.isLoggedIn" to="/rooms/new" class="hover:text-ink">방 개설</RouterLink>
      <RouterLink v-if="auth.isLoggedIn" to="/me" class="hover:text-ink">마이페이지</RouterLink>
    </nav>

    <div class="flex-1"></div>

    <div v-if="auth.isLoggedIn" class="flex items-center gap-3">
      <!-- F3: /wallet/charge는 아직 stub — 실제 충전은 WalletView의 ChargeModal이다.
           라우트·ChargeView는 남겨두되(추후 화면 이관 시 재연결) 칩은 동작하는 지갑 화면으로 보낸다. -->
      <RouterLink
        to="/wallet/ledger"
        title="충전하기"
        class="bg-terra-tint text-terra-tint-text flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs tabular-nums"
      >
        <span class="text-faint">거래</span><b>128,000P</b
        ><span class="text-terra font-bold">+</span>
      </RouterLink>
      <div
        class="bg-slate-tint text-slate-tint-text flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs tabular-nums"
      >
        <span class="text-faint">베팅</span><b>2,400BP</b>
      </div>
      <RouterLink
        to="/me"
        title="마이페이지"
        aria-label="마이페이지"
        class="bg-terra-tint text-terra-tint-text flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold"
      >
        {{ avatarInitial }}
      </RouterLink>
    </div>

    <div v-else class="flex items-center gap-2">
      <RouterLink
        to="/login"
        class="border-line text-ink rounded-full border px-4 py-2 text-sm font-medium"
      >
        로그인
      </RouterLink>
      <!-- F1: /signup은 아직 stub — 실제 회원가입은 LoginView가 mode=signup 쿼리로 렌더하는 SignupStep이다.
           /signup 라우트·SignupView는 남겨두되(추후 화면 이관 시 재연결) 헤더는 동작하는 화면으로 보낸다. -->
      <RouterLink
        :to="{ path: '/login', query: { mode: 'signup' } }"
        class="bg-terra text-on-dark rounded-full px-4 py-2 text-sm font-semibold"
      >
        회원가입
      </RouterLink>
    </div>
  </header>
</template>
