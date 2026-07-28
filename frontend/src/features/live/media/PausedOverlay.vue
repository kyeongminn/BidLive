<script setup lang="ts">
// 라이브 일시정지 오버레이 (BID-05, S15P11A704-377) — 판매자 연결이 끊겨 경매가 일시정지되면
// 스테이지 위에 안내를 덮는다. 데이터는 live 스토어의 auctionStatus(핸들러가 AUCTION_PAUSED로 'PAUSED',
// AUCTION_RESUMED로 'LIVE'로 되돌린다). 지금까진 상태만 세팅되고 화면에 표시되는 곳이 없어 시청자가
// 일시정지를 알 수 없던 반쪽 배선을 닫는다.
//
// #video 슬롯에서 LiveStage와 형제로 얹혀 스테이지 컨테이너(LiveLayout, relative·overflow-hidden)에 클리핑된다.
// 스테이지는 다크라 on-dark 토큰만 쓴다. 일시정지는 경고 성격이라 레드(규칙 1의 라이브·입찰 기능색)를 쓰지 않고
// 중립 톤으로 표시한다(LiveStage 경고 오버레이와 같은 결).
//
// 유예 시간(graceEndAt) 카운트다운 (S15P11A704-410) — 서버 권위 타이머(useCountdown, endsAt+serverOffset 방식, 규칙 5)로
// 남은 유예를 표시한다. graceEndAt(AUCTION_PAUSED, ⚠️ BE '예정'·계약 확정은 411)·serverOffset 미수신이면 null → 폴백 문구.
import { computed } from 'vue'
import { useLiveStore } from '@/stores/live'
import { useCountdown } from '@/shared/lib/useCountdown'

const live = useLiveStore()
const paused = computed(() => live.auctionStatus === 'PAUSED')

const { remainingMs, display } = useCountdown(() => live.pausedGraceEndAt, {
  serverOffset: () => live.serverOffset,
})
const counting = computed(() => remainingMs.value !== null && remainingMs.value > 0)
const expired = computed(() => remainingMs.value === 0) // 유예 마감 도달(재개 못 함 → 곧 종료)
</script>

<template>
  <!-- PAUSED일 때만 스테이지를 덮는다. z-[5]지만, FE1 타이틀 바·타이머 칩(z-[6]) 아래로 가는 진짜 이유는
       슬롯 래퍼가 z-auto라 z 값으로는 z-[6]을 못 이기기 때문이다(VibeOverlay.vue:50-51 발견). z를 올려도
       칩 위로는 안 올라가니, 칩을 덮어야 하면 z가 아니라 그 발견을 먼저 볼 것. -->
  <div
    v-if="paused"
    class="paused-overlay text-on-dark bg-ink/70 absolute inset-0 z-[5] flex flex-col items-center justify-center gap-3 px-6 text-center backdrop-blur-sm"
    role="status"
  >
    <!-- 중립 경고 아이콘(레드 배제, 규칙 1) — LiveStage 재연결 배지와 같은 삼각 경고. 장식이라 스크린리더에서 숨김 -->
    <svg
      class="h-9 w-9 opacity-80"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path
        d="M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
      />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
    <p class="text-[15px] font-semibold">판매자 연결이 끊겼어요</p>
    <!-- 유예 카운트다운(S15P11A704-410) — graceEndAt·serverOffset이 있으면 남은 유예를 서버 권위로 표시,
         만료면 종료 안내, 미수신이면 폴백 문구 -->
    <template v-if="counting">
      <p class="text-on-dark-dim text-[13px] leading-relaxed">
        유예 시간 안에 다시 연결되면 경매가 이어져요
      </p>
      <p class="text-[13px] font-semibold tabular-nums">남은 유예 {{ display }}</p>
    </template>
    <p v-else-if="expired" class="text-on-dark-dim text-[13px] leading-relaxed">
      유예 시간이 끝나 곧 종료 처리돼요
    </p>
    <p v-else class="text-on-dark-dim text-[13px] leading-relaxed">
      유예 시간 안에 다시 연결되면 경매가 이어져요 — 잠시 기다려 주세요
    </p>
  </div>
</template>

<style scoped>
.paused-overlay {
  animation: paused-fade-in 0.2s ease forwards;
}
@keyframes paused-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .paused-overlay {
    animation: none;
  }
}
</style>
