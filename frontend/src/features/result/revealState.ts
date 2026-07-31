// 마감 → 집계 → 공개 오버레이의 상태 기계 (S15P11A704-66).
//
// WS 이벤트 봉투는 백엔드 공통 규격 `{ type, data }`다 (AGENTS.md 규칙 9).
// 필드는 「WebSocket 이벤트 명세」의 Payload 열을 그대로 옮겼다.
//
// ⚠️ `stores/live.ts`(FE2 소유)에는 아직 `auctionStatus`가 없다. 계약 개정은 별도 이슈라
// 지금은 이 composable을 화면 로컬로 들고 있는다 — 스토어에 자리가 생기면 그대로 옮긴다.

import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { NoSaleReason } from '@/shared/api/results'

/** BID-07 — 서버 기준 마감. 신규 입찰·예측을 차단하고 BID-10 집계 중 화면으로 넘어간다 */
export interface AuctionEndedEvent {
  type: 'AUCTION_ENDED'
  data: { endedAt: string; status: string }
}

/** BID-07 — 비크리 정산 완료. 낙찰자와 최종가를 전원에게 동시에 공개한다 */
export interface AuctionSettledEvent {
  type: 'AUCTION_SETTLED'
  data: {
    winner: string
    highestBidAmount: number
    secondHighestBidAmount: number
    finalPrice: number
    resultType: string
  }
}

/** BID-07 — 유효 입찰이 없거나 낙찰 없이 종료 */
export interface AuctionNoSaleEvent {
  type: 'AUCTION_NO_SALE'
  data: { reason: NoSaleReason; endedAt: string }
}

/** DEAL-09 — 운영 강제 종료 + 환급 완료. 서버 구현 완료(S15P11A704-522) */
export interface AuctionCanceledEvent {
  type: 'AUCTION_CANCELED'
  data: { reason: string; endedAt: string; resultPath: string }
}

export type RevealSocketEvent =
  AuctionEndedEvent | AuctionSettledEvent | AuctionNoSaleEvent | AuctionCanceledEvent

/** `hidden`을 뺀 나머지가 오버레이가 실제로 그리는 국면이다 */
export type RevealPhase = 'hidden' | 'settling' | 'sold' | 'nosale' | 'canceled'

export interface RevealState {
  phase: Ref<RevealPhase>
  winnerLabel: Ref<string>
  finalPrice: Ref<number>
  highestBidAmount: Ref<number | null>
  reasonText: Ref<string>
  /** 마감 이후인지 — 입찰·예측 입력을 막는 기준 */
  isEnded: ComputedRef<boolean>
  /** "자세히" 버튼이 갈 라우트 이름 */
  detailRouteName: ComputedRef<'result' | 'nosale'>
  apply: (event: RevealSocketEvent) => void
  /** 오버레이만 걷는다 — 마감 사실(`isEnded`)은 되돌리지 않는다 */
  dismiss: () => void
}

export function useRevealState(): RevealState {
  const phase = ref<RevealPhase>('hidden')
  /** 오버레이를 닫아도 "이미 끝났다"는 사실은 남아야 입력이 다시 열리지 않는다 */
  const ended = ref(false)

  const winnerLabel = ref('')
  const finalPrice = ref(0)
  const highestBidAmount = ref<number | null>(null)
  const reasonText = ref('')
  const settledPhase = ref<Exclude<RevealPhase, 'hidden' | 'settling'>>('sold')

  function apply(event: RevealSocketEvent) {
    switch (event.type) {
      case 'AUCTION_ENDED':
        ended.value = true
        phase.value = 'settling'
        break
      case 'AUCTION_SETTLED':
        ended.value = true
        winnerLabel.value = event.data.winner
        finalPrice.value = event.data.finalPrice
        highestBidAmount.value = event.data.highestBidAmount
        settledPhase.value = 'sold'
        phase.value = 'sold'
        break
      case 'AUCTION_NO_SALE':
        ended.value = true
        reasonText.value = event.data.reason
        settledPhase.value = 'nosale'
        phase.value = 'nosale'
        break
      case 'AUCTION_CANCELED':
        ended.value = true
        reasonText.value = event.data.reason
        settledPhase.value = 'canceled'
        phase.value = 'canceled'
        break
    }
  }

  function dismiss() {
    phase.value = 'hidden'
  }

  return {
    phase,
    winnerLabel,
    finalPrice,
    highestBidAmount,
    reasonText,
    isEnded: computed(() => ended.value),
    detailRouteName: computed(() => (settledPhase.value === 'sold' ? 'result' : 'nosale')),
    apply,
    dismiss,
  }
}
