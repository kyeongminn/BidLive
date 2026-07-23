<script setup lang="ts">
// BID-10 집계 중 → 낙찰 공개 오버레이 (S15P11A704-66). 디자인 원본의 `#reveal`.
//
// 흐름은 서버 이벤트가 그대로 끌고 간다 (AGENTS.md 규칙 5 — 클라이언트가 마감을 자체 판단하지 않는다).
//   AUCTION_ENDED  → `settling` : 입력 차단 + 봉투 여는 중
//   AUCTION_SETTLED→ `sold`     : 낙찰자 공개 + 낙찰가 카운트업 + 컨페티
//   AUCTION_NO_SALE→ `nosale`   : 유찰 카드 (컨페티 없음 — 축하할 일이 아니다)
//   AUCTION_CANCELED→`canceled` : 운영 강제 종료 (DEAL-09)
//
// 규칙 6: 이 오버레이가 공개하는 타인 금액은 **종료 후 확정된 낙찰가·최고가**뿐이다.
// 진행 중에는 이 컴포넌트가 뜨지 않는다.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatAmount, formatPoint } from '@/shared/lib/point'
import { fireConfetti } from './confetti'
import { useCountUp } from './useCountUp'
import type { RevealPhase } from './revealState'

const props = withDefaults(
  defineProps<{
    /** `hidden`이면 부모가 아예 렌더하지 않는다 */
    phase: Exclude<RevealPhase, 'hidden'>
    /** 집계 중 세어 올릴 입찰 건수 */
    bidCount?: number
    /** 서버가 마스킹한 낙찰자 라벨 */
    winnerLabel?: string
    /** 2등가로 확정된 최종 낙찰가 */
    finalPrice?: number
    /** 최고 입찰가 — 낙찰가와 다르다는 것이 비크리의 핵심이라 함께 보여준다 */
    highestBidAmount?: number | null
    /** 강제 종료 사유 문구 */
    reasonText?: string
  }>(),
  {
    bidCount: 0,
    winnerLabel: '',
    finalPrice: 0,
    highestBidAmount: null,
    reasonText: '',
  },
)

const emit = defineEmits<{
  /** 창 닫기 — 오버레이만 걷고 화면에는 남는다 */
  close: []
  /** 결과/유찰 화면으로 이동 */
  detail: []
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
const primaryButton = ref<HTMLButtonElement | null>(null)
let stopConfetti: (() => void) | null = null

const tallyCount = useCountUp(() => (props.phase === 'settling' ? props.bidCount : 0), {
  durationMs: 1760,
})
const revealedPrice = useCountUp(() => (props.phase === 'sold' ? props.finalPrice : 0), {
  durationMs: 1100,
  delayMs: 350,
})

const detailLabel = computed(() =>
  props.phase === 'sold'
    ? '낙찰 결과 자세히 →'
    : props.phase === 'canceled'
      ? '정산 내역 보기 →'
      : '유찰 안내 자세히 →',
)

/**
 * `AUCTION_CANCELED.reason`은 명세상 자유 문자열이라 코드가 그대로 올 수 있다.
 * 화면에 원문 enum을 노출하지 않도록 아는 값만 우리말로 바꾸고, 모르면 일반 문구로 덮는다.
 */
const REASON_LABEL: Record<string, string> = {
  FORCED: '운영 검토',
  FORCED_END: '운영 검토',
  HOST_LEFT: '판매자 이탈',
  NO_BID: '입찰 없음',
}

const reasonLabel = computed(() => REASON_LABEL[props.reasonText] ?? '운영 검토')

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.phase !== 'settling') emit('close')
}

watch(
  () => props.phase,
  (phase) => {
    stopConfetti?.()
    stopConfetti = null
    if (phase === 'sold' && canvas.value !== null) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reduced) {
        const target = canvas.value
        window.setTimeout(() => {
          stopConfetti = fireConfetti(target)
        }, 500)
      }
    }
    if (phase !== 'settling') {
      void Promise.resolve().then(() => primaryButton.value?.focus())
    }
  },
  { immediate: true },
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  stopConfetti?.()
  stopConfetti = null
})
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center px-5"
    role="dialog"
    aria-modal="true"
    aria-label="경매 종료"
  >
    <div class="bg-ink/70 absolute inset-0 backdrop-blur-md" aria-hidden="true" />
    <canvas
      ref="canvas"
      class="pointer-events-none fixed inset-0 z-[2]"
      :class="phase !== 'sold' && 'hidden'"
      aria-hidden="true"
    />

    <!-- ① 집계 중 (BID-10) — 서버가 2등가를 판정하는 실제 대기 구간 -->
    <div
      v-if="phase === 'settling'"
      class="text-on-dark relative z-[3] text-center"
      aria-live="polite"
    >
      <p class="text-on-dark-dim text-[13px] tracking-[0.2em]">＼ 마감 ／</p>
      <div class="my-[22px] flex justify-center gap-[9px]" aria-hidden="true">
        <span v-for="i in 3" :key="i" class="envelope bg-on-dark/30 h-[17px] w-[13px] rounded-sm" />
      </div>
      <p class="text-[26px] font-bold tracking-tight">입찰 봉투를 여는 중</p>
      <p class="text-on-dark-dim mt-2.5 text-[13px] tabular-nums">
        <b class="text-on-dark">{{ formatAmount(tallyCount) }}</b
        >건의 입찰을 확인하고 있어요
      </p>
    </div>

    <!-- ② 낙찰 공개 — 전원 동시 -->
    <div v-else-if="phase === 'sold'" class="reveal-card text-on-dark relative z-[3] text-center">
      <p class="text-terra-tint text-[13px] tracking-[0.2em]">＼ 전원 동시 공개 ／</p>
      <p class="mt-3.5 text-[42px] leading-tight font-bold tracking-tight tabular-nums">
        {{ winnerLabel }} <span class="text-[16px] font-normal opacity-70">님</span>
      </p>
      <div
        class="bg-surface text-ink mx-auto mt-[22px] w-[320px] max-w-full rounded-[22px] p-6 shadow-2xl"
      >
        <p class="text-dim text-[13px]">최종 낙찰가 (2등 입찰가)</p>
        <p class="text-terra text-[48px] leading-none font-bold tracking-tight tabular-nums">
          {{ formatPoint(revealedPrice) }}
        </p>
        <p v-if="highestBidAmount !== null" class="text-faint mt-1.5 text-[12px] tabular-nums">
          최고 입찰 {{ formatPoint(highestBidAmount) }} · 2등가로 확정
        </p>
      </div>
      <p class="text-on-dark-dim mt-3 text-[12.5px]">
        미낙찰자 홀드 전액 즉시 복구 · 낙찰자는 2등 입찰가만 지불
      </p>
      <div class="mt-5 flex justify-center gap-2.5">
        <button
          type="button"
          class="text-on-dark rounded-[10px] border border-white/40 px-[22px] py-3 text-[14px] font-medium transition active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
          @click="emit('close')"
        >
          창 닫기
        </button>
        <button
          ref="primaryButton"
          type="button"
          class="bg-surface text-terra rounded-[10px] px-[26px] py-3 text-[14px] font-bold transition active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
          @click="emit('detail')"
        >
          {{ detailLabel }}
        </button>
      </div>
    </div>

    <!-- ③ 유찰 · 강제 종료 — 낙찰자가 없으므로 가격 카드 대신 해제 안내 -->
    <div v-else class="reveal-card text-on-dark relative z-[3] text-center">
      <p class="text-on-dark-dim text-[13px] tracking-[0.2em]">＼ 마감 ／</p>
      <p class="mt-3.5 text-[34px] leading-tight font-bold tracking-tight">
        {{ phase === 'canceled' ? '운영팀이 방송을 종료했어요' : '낙찰 없이 종료됐어요' }}
      </p>
      <div
        class="mx-auto mt-[22px] w-[320px] max-w-full rounded-[22px] bg-white/10 p-6 backdrop-blur-sm"
      >
        <p class="text-on-dark-dim text-[13px]">
          {{ phase === 'canceled' ? '종료 사유' : '유효 입찰' }}
        </p>
        <p class="text-on-dark mt-1 text-[24px] leading-snug font-bold tabular-nums">
          {{ phase === 'canceled' ? reasonLabel : '0건' }}
        </p>
      </div>
      <p class="text-on-dark-dim mt-3 text-[12.5px] tabular-nums">
        참여자 홀드 전액 즉시 해제 · 예측 베팅 전액 환불
      </p>
      <div class="mt-5 flex justify-center gap-2.5">
        <button
          type="button"
          class="text-on-dark rounded-[10px] border border-white/40 px-[22px] py-3 text-[14px] font-medium transition active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
          @click="emit('close')"
        >
          창 닫기
        </button>
        <button
          ref="primaryButton"
          type="button"
          class="bg-surface text-terra rounded-[10px] px-[26px] py-3 text-[14px] font-bold transition active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
          @click="emit('detail')"
        >
          {{ detailLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes reveal-pop {
  from {
    transform: translateY(40px) scale(0.9);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

.reveal-card {
  animation: reveal-pop 0.52s cubic-bezier(0.18, 1.2, 0.4, 1) forwards;
}

@keyframes reveal-envelope {
  0%,
  100% {
    transform: scaleY(1);
    opacity: 0.35;
  }
  50% {
    transform: scaleY(1.5);
    opacity: 0.9;
  }
}

.envelope {
  animation: reveal-envelope 1.05s cubic-bezier(0.77, 0, 0.175, 1) infinite;
}

.envelope:nth-child(2) {
  animation-delay: 0.14s;
}

.envelope:nth-child(3) {
  animation-delay: 0.28s;
}

@media (prefers-reduced-motion: reduce) {
  .reveal-card,
  .envelope {
    animation: none;
    opacity: 1;
  }
}
</style>
