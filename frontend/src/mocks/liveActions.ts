// 라이브 액션(BID-06 입찰 · PRED-01 예측 · WS-03 스냅샷) 목 응답.
//
// **백엔드 연동 전 임시 파일이다.** 응답 필드는 「최종(종합) 명세서」의 각 API 명세를 그대로 옮겼고,
// 실 API가 붙으면 이 파일을 지우고 `shared/api/*`의 목 분기만 걷어내면 된다.
// 타입은 계약 레이어(`shared/api/*`)에서 가져온다 — 목이 계약을 정의하면 계약이 둘로 갈린다.
// 목이 만든 값이라도 **명세에 없는 필드를 지어내지 않는다** — 붙일 때 계약이 어긋나기 때문이다.

import type { PlaceBidResponse } from '@/shared/api/bids'
import type { SubmitPredictionResponse } from '@/shared/api/predictions'
import type { RealtimeState } from '@/features/live/socket/realtimeState'

/** 네트워크 왕복 흉내 — 제출 중 상태(pending)가 화면에서 보이게 하는 최소 지연 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * BID-06 목 응답. 홀드는 **차액만** 잡힌다(명세: "가용 거래 포인트가 추가 홀드 금액 이상이어야 한다").
 * 검증은 서버가 최종 판정하므로 목에서도 통과시키고, 화면 쪽 사전 검증은 BidDock이 담당한다.
 */
export async function mockSubmitBid(
  auctionId: number,
  amount: number,
  previousBidAmount: number | null,
  availableBalance: number,
): Promise<PlaceBidResponse> {
  await delay(320)
  const additionalHoldAmount = amount - (previousBidAmount ?? 0)
  return {
    auctionId,
    myBidAmount: amount,
    previousBidAmount,
    additionalHoldAmount,
    totalHeldAmount: amount,
    // 지갑 잔액은 음수가 될 수 없다 — 명세에 없는 상태이고 화면은 그대로 그린다.
    // 기준 잔액을 모르는 채로 불리면(목 컨텍스트 누락) `0 - amount`가 되므로 여기서 막는다.
    availableBalance: Math.max(0, availableBalance - additionalHoldAmount),
    submittedAt: new Date().toISOString(),
  }
}

/** PRED-01 목 응답. 방당 1회뿐이므로(`prediction.auction_participant_id` UNIQUE) 재제출 흐름은 없다. */
export async function mockSubmitPrediction(
  auctionId: number,
  predictedPrice: number,
  stakeAmount: number,
): Promise<SubmitPredictionResponse> {
  await delay(320)
  return {
    predictionId: Date.now(),
    auctionId,
    predictedPrice,
    stakeAmount,
    status: 'PLACED',
    submittedAt: new Date().toISOString(),
  }
}

/**
 * WS-03 재접속 스냅샷 목 응답.
 * `myParticipationType`은 `NONE`으로 둔다 — 목 화면은 "구경 중"에서 시작해야
 * 첫 액션으로 역할이 확정되는 흐름(§4-1)을 그대로 시연할 수 있다.
 */
export async function mockRealtimeState(): Promise<RealtimeState> {
  await delay(120)
  const endAt = new Date(Date.now() + 4 * 60_000 + 12_000)
  return {
    stateVersion: 184,
    auctionStatus: 'OPEN',
    endAt: endAt.toISOString(),
    remainingSeconds: 252,
    extendCount: 1,
    bidCount: 12,
    bidParticipantCount: 9,
    viewerCount: 24,
    myBidAmount: null,
    myParticipationType: 'NONE',
    pinnedNotice: null,
    amIMuted: false,
    mutedUntil: null, // 뮤트 아님 → null (S15P11A704-301 정합: amIMuted=false면 시각도 null)
  }
}
