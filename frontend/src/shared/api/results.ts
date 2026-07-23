// DEAL-06·DEAL-08 경매 결과 조회 API (S15P11A704-59)
//
// 명세 근거: GET /api/v1/auction-rooms/{auctionId}/result
// 하나의 엔드포인트가 **낙찰(SOLD)과 유찰/강제 종료를 서로 다른 모양**으로 돌려준다.
// 그래서 `resultType`을 판별자로 하는 유니온으로 모델링하고, 화면은 `isSoldResult()`로 분기한다.
// (`docs/02`가 `/rooms/:id/result`와 `/rooms/:id/nosale` 두 화면으로 나눈 것과 대응된다.)

import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { AUCTION_ROOMS_PATH } from '@/shared/api/rooms'
import type { MaskedBidEntry } from '@/shared/api/bids'
import type { PredictionBandResult } from '@/shared/api/predictions'
import type { Id } from '@/shared/api/types'

/** 유찰·강제 종료 사유 (명세 「종료 사유」 표의 3값) */
export type NoSaleReason = 'NO_BID' | 'HOST_LEFT' | 'FORCED'

/** 결과 종류. `SOLD` 외에는 전부 유찰·강제 종료 분기다 */
export type AuctionResultType = 'SOLD' | NoSaleReason

/**
 * 조회자 역할. 명세 예시에는 `LOSING_BIDDER`·`SPECTATOR`만 등장한다.
 * 나머지 두 값은 `docs/02`의 `result` 화면 `data-role`(win/lose/bet/none) 4분기에서 유추한 것으로
 * **서버 값 확인이 필요하다**.
 */
export type ResultViewerRole = 'WINNER' | 'LOSING_BIDDER' | 'PREDICTOR' | 'SPECTATOR'

/** 비크리 — 낙찰가가 최고가가 아니라 2등가로 결정된다 */
export type PriceDecisionType = 'SECOND_PRICE' | 'RESERVE_PRICE'

export interface MySettlement {
  /** 명세 예시에는 `LOST`만 등장한다 — 값 목록 미확인 */
  result: string
  /** 미낙찰로 해제된 홀드 금액 */
  releasedAmount?: number
  /** 낙찰로 결제된 금액 */
  paidAmount?: number
}

/** 낙찰 결과 */
export interface SoldAuctionResult {
  auctionId: Id
  resultType: 'SOLD'
  viewerRole: ResultViewerRole
  /** 서버가 마스킹한 낙찰자 라벨 */
  winnerLabel: string
  /** 실제 낙찰가(2등가). 최고 입찰가와 다를 수 있다 — 합쳐 표기하면 비크리의 핵심이 사라진다 */
  finalPrice: number
  priceDecisionType: PriceDecisionType
  /** 관전자에게는 없을 수 있다 */
  mySettlement: MySettlement | null
  /** 종료 후에만 공개되는 마스킹된 전체 입찰 내역 (본인 행은 `"나"`) */
  bids: MaskedBidEntry[]
  /** 예측 정산 전이면 빈 배열 */
  predictionBands: PredictionBandResult[]
}

/** 유찰·강제 종료 결과 */
export interface NoSaleAuctionResult {
  auctionId: Id
  resultType: NoSaleReason
  viewerRole: ResultViewerRole
  /** 화면에 그대로 띄우는 안내 문구 (예: "판매자 이탈로 종료됐어요") */
  message: string
  /** 해제된 입찰 홀드 총액. `NO_BID`면 해제할 홀드가 없다 */
  holdReleaseAmount: number
  /** 환불된 예측 스테이크 총액 */
  predictionRefundAmount: number
  /** 판매자에게만 의미 있는 재등록 가능 여부. `FORCED`면 false (운영 검토 안내로 대체) */
  canRelist: boolean
}

export type AuctionResultResponse = SoldAuctionResult | NoSaleAuctionResult

/** 판별자 가드 — 낙찰가·낙찰자 영역은 이 분기 안에서만 렌더한다 */
export function isSoldResult(result: AuctionResultResponse): result is SoldAuctionResult {
  return result.resultType === 'SOLD'
}

/**
 * DEAL-06·DEAL-08 경매 결과 조회.
 * 결과가 확정되기 전에는 조회할 수 없고, 마스킹은 전부 서버가 한다(AGENTS.md 규칙 6).
 */
export async function getAuctionResult(auctionId: Id): Promise<AuctionResultResponse> {
  if (isMockApi()) {
    await mockDelay()
    const sold: SoldAuctionResult = {
      auctionId,
      resultType: 'SOLD',
      viewerRole: 'LOSING_BIDDER',
      winnerLabel: '김**',
      finalPrice: 74_000,
      priceDecisionType: 'SECOND_PRICE',
      mySettlement: { result: 'LOST', releasedAmount: 61_000 },
      bids: [
        { bidderLabel: '박**', amount: 82_000, submittedAt: new Date().toISOString() },
        { bidderLabel: '나', amount: 61_000, submittedAt: new Date().toISOString() },
      ],
      predictionBands: [],
    }
    return sold
  }
  const { data } = await http.get<AuctionResultResponse>(
    `${AUCTION_ROOMS_PATH}/${auctionId}/result`,
  )
  return data
}
