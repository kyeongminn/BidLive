<script setup lang="ts">
// PRED-05 오늘 예측 수익률 리더보드 티커 (S15P11A704-309). 디자인 원본 `main`·`livelist`의 `.ticker`.
//
// 트랙을 2벌 복제해 `-50%`까지 흐르면 첫 벌의 시작과 정확히 겹친다 — 원본 `.tk-half` 2개 구조 그대로다.
// 두 번째 벌은 같은 내용의 시각적 반복이라 `aria-hidden`으로 스크린리더에서 뺀다.
//
// hover 정지는 장식이 아니다: 흐르는 텍스트가 클릭 목표라 멈추지 않으면 누를 수가 없다.
// (원본도 같은 이유로 주석을 달아 뒀다.)
//
// ⚠️ 진행 중 베팅은 들어오지 않는다 — **정산된 것만** 집계한다. 진행 중 베팅을 넣으면
// 예측이 새어나가 herding 방지 원칙이 깨진다(AGENTS.md 규칙 7). 그 필터는 서버 몫이고,
// 순위·수익률도 서버가 끝낸 계산이라 화면은 정렬도 재계산도 하지 않는다.
import { onMounted, ref } from 'vue'
import { getDailyLeaderboard, type LeaderboardEntry } from '@/shared/api/predictions'
import { formatPayoutRate, rankMark } from '@/shared/lib/leaderboard'

/** 명세 비고: 홈은 `size=10`, 마이페이지는 커서 페이지(기본 20) */
const HOME_SIZE = 10

const entries = ref<LeaderboardEntry[]>([])
const pending = ref(true)

onMounted(async () => {
  try {
    const response = await getDailyLeaderboard({ size: HOME_SIZE })
    entries.value = response.items
  } catch {
    // 티커는 홈의 곁다리다. 실패를 화면에 띄우는 대신 조용히 접는다 —
    // 여기서 오류 배너를 그리면 정작 중요한 라이브 목록 위에 얹힌다.
    entries.value = []
  } finally {
    pending.value = false
  }
})
</script>

<template>
  <!--
    조회 전에는 **자리를 비우지 않는다** — 나중에 나타나면 아래 목록이 통째로 밀린다.
    받아 보니 비었거나(그날 정산된 예측이 없다) 실패했으면 그때는 통째로 접는다.
    빈 알약만 남기면 고장난 것처럼 보이고, 티커는 없어도 되는 요소다.
  -->
  <div
    v-if="pending"
    class="border-line bg-surface text-faint rounded-full border py-[9px] text-center text-[12.5px]"
  >
    오늘의 예측 순위를 불러오는 중이에요
  </div>

  <!-- 클릭하면 마이페이지 리더보드 탭으로 (탭은 S15P11A704-336에서 생겼다) -->
  <RouterLink
    v-else-if="entries.length > 0"
    :to="{ name: 'my-page', query: { tab: 'board' } }"
    class="ticker border-line bg-surface relative block overflow-hidden rounded-full border py-[9px]"
    title="오늘 낙찰가 예측 수익률 순위 · 눌러서 전체 보기"
  >
    <div class="tk-track flex w-max">
      <div v-for="half in 2" :key="half" class="tk-half" :aria-hidden="half === 2 || undefined">
        <span v-for="entry in entries" :key="entry.rank" class="tk-rank">
          <span class="text-[13px]">{{ rankMark(entry.rank) }}</span>
          <b class="text-ink font-semibold">{{ entry.nickname }}</b>
          <span class="text-terra font-bold tabular-nums">
            {{ formatPayoutRate(entry.payoutRate, { withSign: true }) }}
          </span>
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
