<script setup lang="ts">
// BID-04 Vibe 오버레이 (S15P11A704-357) — 라이브 스테이지 위로 "지금 벌어지는 일"(누군가 베팅 중 등) 칩이
// 떠올랐다 사라진다. 랜딩이 예고한 연출을 라이브에서 재현한다.
//
// 데이터는 live 스토어의 vibeFeed(핸들러가 BID_ACCEPTED로 갱신, BID-04). 이 컴포넌트는 #video 슬롯에서
// LiveStage와 형제로 얹혀 스테이지 컨테이너(LiveLayout, relative·overflow-hidden)에 클리핑된다.
//
// 레드는 규칙 1의 "지금 벌어지는 일 — 라이브·입찰" 기능색이라 Vibe에 맞다(랜딩도 빨강 칩). 색·폰트는 토큰만.
// 클릭을 막지 않도록 pointer-events-none, 스크린리더 스팸 방지로 aria-hidden(집계·상태는 #action이 announce).
import { onUnmounted, ref, watch } from 'vue'
import { useLiveStore } from '@/stores/live'

const live = useLiveStore()

// 화면엔 최근 몇 개만 겹쳐 띄운다. 각 칩은 애니메이션이 끝나면 스스로 사라진다.
const MAX_CHIPS = 4
const CHIP_LIFE_MS = 4200 // .vibe-chip 애니메이션 길이와 맞춘다
const chips = ref<{ id: number; text: string }[]>([])
let seq = 0

// vibeFeed가 늘어날 때(새 Vibe)만 마지막 메시지를 칩으로 띄운다. 줄어듦($reset 등)은 무시한다.
watch(
  () => live.vibeFeed.length,
  (len, prev) => {
    if (len <= (prev ?? 0)) return
    const text = live.vibeFeed[len - 1]
    if (!text) return
    const id = ++seq
    chips.value = [...chips.value, { id, text }].slice(-MAX_CHIPS)
    setTimeout(() => {
      chips.value = chips.value.filter((c) => c.id !== id)
    }, CHIP_LIFE_MS)
  },
)

onUnmounted(() => {
  chips.value = []
})
</script>

<template>
  <div class="pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true">
    <div class="absolute bottom-4 left-4 flex flex-col items-start gap-1.5">
      <span
        v-for="c in chips"
        :key="c.id"
        class="vibe-chip bg-red/90 text-on-dark max-w-[80%] truncate rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-lg backdrop-blur-sm"
        >{{ c.text }}</span
      >
    </div>
  </div>
</template>

<style scoped>
.vibe-chip {
  animation: vibe-rise 4.2s cubic-bezier(0.23, 1, 0.32, 1) forwards;
}
@keyframes vibe-rise {
  0% {
    transform: translateY(10px);
    opacity: 0;
  }
  10% {
    transform: translateY(0);
    opacity: 1;
  }
  72% {
    opacity: 1;
  }
  100% {
    transform: translateY(-26px);
    opacity: 0;
  }
}
/* 모션 최소화 선호 시 이동 없이 페이드만 (규칙: reduced-motion 대안) */
@media (prefers-reduced-motion: reduce) {
  .vibe-chip {
    animation: vibe-fade 4.2s ease forwards;
  }
  @keyframes vibe-fade {
    0%,
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
}
</style>
