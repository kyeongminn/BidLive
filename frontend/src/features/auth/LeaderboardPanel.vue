<script setup lang="ts">
// PRED-05 마이페이지 「리더보드」 패널 — 와이어프레임 mypage의 `board` 패널.
//
// 순위·수익률은 서버가 끝낸 계산이다(그날 정산분만, `payoutRate = 지급 ÷ 스테이크 × 100`).
// 화면은 정렬도 재계산도 하지 않는다 — 동률 처리 규칙까지 서버에 있다.
//
// ⚠️ 날짜를 넘기지 않으므로 **오늘이 아니라 어제 순위다**(기본값 Asia/Seoul 어제, 오늘은 400).
// 문구도 전부 어제 기준이다. 날짜 선택 UI는 없다 — 필요해지면 그때 붙인다.
//
// `myRank`는 목록과 별도로 받는다. 순위권 밖이어도 자기 순위는 보여야 하기 때문이다.
import { computed, onMounted, ref } from 'vue'
import { toApiError } from '@/shared/api/errors'
import { getDailyLeaderboard, type LeaderboardEntry } from '@/shared/api/predictions'
import { formatPoint } from '@/shared/lib/point'
import { formatPayoutRate, rankMark } from '@/shared/lib/leaderboard'

const items = ref<LeaderboardEntry[]>([])
const myRank = ref<LeaderboardEntry | null>(null)
const pending = ref(true)
const loadError = ref<string | null>(null)

const isEmpty = computed(() => items.value.length === 0)

// 「집계 중이에요」 문구는 붙일 자리가 없다 (MR !285 리뷰 제안 검토 결과).
// 옛 명세엔 `503 LEADERBOARD_NOT_READY`가 있었지만 구현·현행 명세 어디에도 없다 —
// `PredictionLeaderboardQueryErrorCode`는 `INVALID_RANKING_DATE`·`INVALID_PAGE_SIZE`·
// `INVALID_CURSOR`·`UNAUTHORIZED` 넷뿐이고 핸들러는 400/401만 낸다.
// 배치 미실행은 이제 **빈 응답**으로 오고, 명세가 "집계 대상 0명과 배치 미실행은 구분하지 않는다"고
// 못 박아서 화면이 둘을 갈라 말할 근거 자체가 없다. 코드로 분기하면 영영 안 도는 죽은 가지가 된다.

// 순위 표기·수익률 서식은 홈 티커와 **같은 규칙**이라 `shared/lib/leaderboard`에 둔다.
// 각자 들고 있으면 한쪽만 고쳐도 아무도 모른다 (S15P11A704-76).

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
      어제 낙찰가 예측 수익률 순위 · 정산된 베팅만 집계 · 매일 자정 이후 갱신
    </p>

    <p v-if="pending" class="text-faint py-8 text-center text-[13px]">불러오는 중이에요…</p>
    <p v-else-if="loadError" class="text-red py-8 text-center text-[13px]" role="alert">
      {{ loadError }}
    </p>
    <p v-else-if="isEmpty" class="text-faint py-8 text-center text-[13px]">
      어제 정산된 예측이 없어요.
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
          {{ formatPayoutRate(myRank.payoutRate) }}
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
            {{ formatPayoutRate(entry.payoutRate) }}
          </span>
        </li>
      </ol>
    </template>
  </div>
</template>
