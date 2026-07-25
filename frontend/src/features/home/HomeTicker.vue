<script setup lang="ts">
// PRED-05 오늘 예측 수익률 리더보드 티커 (S15P11A704-309). 디자인 원본 `main`·`livelist`의 `.ticker`.
//
// 트랙을 2벌 복제해 `-50%`까지 흐르면 첫 벌의 시작과 정확히 겹친다 — 원본 `.tk-half` 2개 구조 그대로다.
// 두 번째 벌은 같은 내용의 시각적 반복이라 `aria-hidden`으로 스크린리더에서 뺀다.
//
// hover 정지는 장식이 아니다: 흐르는 텍스트가 클릭 목표라 멈추지 않으면 누를 수가 없다.
// (원본도 같은 이유로 주석을 달아 뒀다.)
//
// ⚠️ 진행 중 베팅은 들어오지 않는다 — 정산된 것만 집계한다(규칙 7, `mocks/homeFeed.ts` 참조).
import { mockLeaders, rankLabel } from '@/mocks/homeFeed'
</script>

<template>
  <!--
    클릭하면 마이페이지로. 원본은 리더보드 탭까지 열지만 `/me`에 그 탭이 아직 없어
    마이페이지 진입까지만 한다 (탭은 Phase 5 범위).
  -->
  <RouterLink
    :to="{ name: 'my-page' }"
    class="ticker border-line bg-surface relative block overflow-hidden rounded-full border py-[9px]"
    title="오늘 낙찰가 예측 수익률 순위 · 눌러서 전체 보기"
  >
    <div class="tk-track flex w-max">
      <div v-for="half in 2" :key="half" class="tk-half" :aria-hidden="half === 2 || undefined">
        <span v-for="(leader, index) in mockLeaders" :key="leader.name" class="tk-rank">
          <span class="text-[13px]">{{ rankLabel(index) }}</span>
          <b class="text-ink font-semibold">{{ leader.name }}</b>
          <span class="text-terra font-bold tabular-nums">+{{ leader.rate }}%</span>
        </span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
/* 양 끝 페이드 — 글자가 테두리에서 잘리지 않고 사라지게 */
.ticker::before,
.ticker::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 64px;
  z-index: 2;
  pointer-events: none;
}
.ticker::before {
  left: 0;
  background: linear-gradient(90deg, var(--color-surface) 20%, transparent);
}
.ticker::after {
  right: 0;
  background: linear-gradient(270deg, var(--color-surface) 20%, transparent);
}

.tk-track {
  animation: tk 38s linear infinite;
}
.ticker:hover .tk-track,
.ticker:focus-visible .tk-track {
  animation-play-state: paused;
}

.tk-half {
  display: flex;
  gap: 44px;
  padding-right: 44px;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--color-dim);
}
.tk-rank {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

@keyframes tk {
  to {
    transform: translateX(-50%);
  }
}

/* 무한 루프는 정지시킨다 — 순위 내용은 그대로 읽을 수 있다 */
@media (prefers-reduced-motion: reduce) {
  .tk-track {
    animation: none;
  }
}
</style>
