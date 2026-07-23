// 라이브 액션(BID-06 입찰 · PRED-01 예측 · WS-03 스냅샷) 목 응답.
//
// **백엔드 연동 전 임시 파일이다.** 응답 필드는 「최종(종합) 명세서」의 각 API 명세를 그대로 옮겼고,
// 실 API가 붙으면 이 파일을 지우고 `features/*/api.ts`의 목 분기만 걷어내면 된다.
// 목이 만든 값이라도 **명세에 없는 필드를 지어내지 않는다** — 붙일 때 계약이 어긋나기 때문이다.

import type { BidResult } from '@/features/bid/api'
import type { PredictionResult } from '@/features/prediction/api'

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
): Promise<BidResult> {
  await delay(320)
  const additionalHoldAmount = amount - (previousBidAmount ?? 0)
  return {
    auctionId,
    myBidAmount: amount,
    previousBidAmount,
    additionalHoldAmount,
    totalHeldAmount: amount,
    availableBalance: availableBalance - additionalHoldAmount,
    submittedAt: new Date().toISOString(),
  }
}

/** PRED-01 목 응답. 방당 1회뿐이므로(`prediction.auction_participant_id` UNIQUE) 재제출 흐름은 없다. */
export async function mockSubmitPrediction(
  auctionId: number,
  predictedPrice: number,
  stakeAmount: number,
): Promise<PredictionResult> {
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
