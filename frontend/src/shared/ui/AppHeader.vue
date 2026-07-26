<script setup lang="ts">
// 전역 헤더 (FE1 앱셸). 와이어프레임 <header> 블록 대응 — 로고·nav·지갑 칩·인증 토글.
// 로그인 상태(h-in)/비로그인(h-out)으로 우측 영역이 통째로 교체된다.
// 지갑 금액은 아직 틀 단계의 자리표시다 — PNT 연동은 후속.
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()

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
      <!--
        와이어프레임은 칩 전체가 충전(`data-go="charge"`)이고 원장은 마이페이지의
        "거래 내역 보기 →"로 들어간다. 그 화면이 아직 stub이라 원장에 닿을 클릭 경로가 없어서,
        **임시로** 금액부를 원장으로 보낸다. 마이페이지를 구현하면 칩 전체를 충전으로 되돌린다.
        충전은 전체 화면이라 어디서 눌렀는지를 넘겨 완료 후 그 자리로 돌려보낸다.
      -->
      <span
        class="bg-terra-tint text-terra-tint-text flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs tabular-nums"
      >
        <RouterLink to="/wallet/ledger" title="거래 포인트 내역" class="flex items-center gap-1.5">
          <span class="text-faint">거래</span><b>128,000P</b>
        </RouterLink>
        <RouterLink
          :to="{ name: 'wallet-charge', query: { redirect: route.fullPath } }"
          title="충전하기"
          class="text-terra font-bold"
        >
          +
        </RouterLink>
      </span>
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
      <RouterLink
        :to="{ name: 'signup' }"
        class="bg-terra text-on-dark rounded-full px-4 py-2 text-sm font-semibold"
      >
        회원가입
      </RouterLink>
    </div>
  </header>
</template>
