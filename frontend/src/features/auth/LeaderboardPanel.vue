<script setup lang="ts">
// PRED-05 마이페이지 「리더보드」 패널 — 와이어프레임 mypage의 `board` 패널.
//
// 순위·수익률은 서버가 끝낸 계산이다(당일 정산분만, `payoutRate = 지급 ÷ 스테이크 × 100`).
// 화면은 정렬도 재계산도 하지 않는다 — 동률 처리 규칙까지 서버에 있다.
//
// `myRank`는 목록과 별도로 받는다. 순위권 밖이어도 자기 순위는 보여야 하기 때문이다.
import { computed, onMounted, ref } from 'vue'
import { toApiError } from '@/shared/api/errors'
import { getDailyLeaderboard, type LeaderboardEntry } from '@/shared/api/predictions'
import { formatPoint } from '@/shared/lib/point'

const items = ref<LeaderboardEntry[]>([])
const myRank = ref<LeaderboardEntry | null>(null)
const pending = ref(true)
const loadError = ref<string | null>(null)

const isEmpty = computed(() => items.value.length === 0)

/** 1~3위는 메달로 (와이어프레임 티커와 같은 표기) */
const MEDALS = ['🥇', '🥈', '🥉']
const rankMark = (rank: number) => MEDALS[rank - 1] ?? `${rank}위`

/** 이미 100을 곱해 온 값이라 그대로 붙인다 */
const ratePercent = (rate: number) => `${Math.round(rate)}%`

onMounted(async () => {
  try {
    const response = await getDailyLeaderboard()
    items.value = response.items
    myRank.value = response.myRank
  } catch (error) {
    loadError.value = toApiError(error).message
  } finally {
    pending.value = false
  }
})
</script>

<template>
  <div>
    <p class="text-faint text-[11.5px] leading-relaxed">
      오늘 낙찰가 예측 수익률 순위 · 정산된 베팅만 집계 · 매일 자정 초기화
    </p>

    <p v-if="pending" class="text-faint py-8 text-center text-[13px]">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="text-red py-8 text-center text-[13px]" role="alert">
      {{ loadError }}
    </p>
    <p v-else-if="isEmpty" class="text-faint py-8 text-center text-[13px]">
      아직 오늘 정산된 예측이 없어요.
    </p>

    <template v-else>
      <!-- 내 순위 — 목록에 없더라도 따로 보여준다 -->
      <div
        v-if="myRank"
        class="bg-slate-tint border-slate mt-3 flex items-center gap-3 rounded-2xl border px-4 py-3"
      >
        <span class="text-slate-tint-text w-11 flex-none text-[13px] font-bold tabular-nums">
          {{ rankMark(myRank.rank) }}
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-ink text-[13.5px] font-semibold">내 순위 · {{ myRank.nickname }}</p>
          <p class="text-slate-tint-text mt-0.5 text-[11.5px] tabular-nums">
            정산 {{ myRank.settledPredictionCount }}건 ·
            {{ formatPoint(myRank.totalStakedPoints, 'BETTING') }} →
            {{ formatPoint(myRank.totalPayoutPoints, 'BETTING') }}
          </p>
        </div>
        <span class="text-slate flex-none text-[15px] font-bold tabular-nums">
          {{ ratePercent(myRank.payoutRate) }}
        </span>
      </div>

      <ol class="mt-2.5 flex flex-col gap-1.5">
        <li
          v-for="entry in items"
          :key="entry.rank"
          class="border-line bg-surface flex items-center gap-3 rounded-xl border px-4 py-2.5"
        >
          <span class="w-11 flex-none text-[13px] font-bold tabular-nums">
            {{ rankMark(entry.rank) }}
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-ink truncate text-[13px] font-semibold">{{ entry.nickname }}</p>
            <p class="text-faint mt-0.5 text-[11px] tabular-nums">
              정산 {{ entry.settledPredictionCount }}건 ·
              {{ formatPoint(entry.totalStakedPoints, 'BETTING') }} →
              {{ formatPoint(entry.totalPayoutPoints, 'BETTING') }}
            </p>
          </div>
          <span class="text-success flex-none text-[14px] font-bold tabular-nums">
            {{ ratePercent(entry.payoutRate) }}
          </span>
        </li>
      </ol>
    </template>
  </div>
</template>
