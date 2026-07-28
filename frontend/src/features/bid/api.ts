// BID-06 금액 직접 입력 입찰 — POST /api/v1/auctions/{auctionId}/bids
// 명세: 「최종(종합) 명세서」 > API 명세 테이블 > 금액 직접 입력 입찰
//
// 입찰은 **소켓이 아니라 REST**다(docs/03 §6-4). 개인 결과는 201 응답으로 즉시 돌아오고,
// 소켓으로는 집계값(BID_ACCEPTED)만 브로드캐스트된다.
// 공개 원칙: 응답에는 본인 금액·홀드만 있고 타인 금액·최고가·2등가·순위는 없다 (AGENTS.md 규칙 6).

import { http } from '@/shared/api/http'
import { AUCTIONS_PATH } from '@/shared/api/bids'
import { isMockApi } from '@/shared/api/mock'
import { extractApiErrorCode } from '@/shared/lib/apiError'
import { mockSubmitBid } from '@/mocks/liveActions'

/** 201 Created 응답 (명세 Response 예시와 필드 1:1) */
export interface BidResult {
  auctionId: number
  /** 갱신된 내 입찰가 */
  myBidAmount: number
  /** 직전 내 입찰가 — 첫 입찰이면 null로 가정한다(명세 예시는 갱신 케이스뿐) */
  previousBidAmount: number | null
  /** 이번 요청으로 추가 홀드된 금액 = myBidAmount - previousBidAmount */
  additionalHoldAmount: number
  /** 이 경매에서 홀드 중인 총액 */
  totalHeldAmount: number
  /** 홀드 반영 후 거래 지갑 가용 잔액 */
  availableBalance: number
  submittedAt: string
}

/** 명세 「오류 응답」 표의 코드 집합 */
export type BidErrorCode =
  | 'INVALID_BID_AMOUNT'
  | 'SELLER_CANNOT_BID'
  | 'AUCTION_NOT_FOUND'
  | 'AUCTION_NOT_LIVE'
  | 'AUCTION_ALREADY_ENDED'
  | 'BID_BELOW_RESERVE_PRICE'
  | 'BID_NOT_HIGHER_THAN_PREVIOUS'
  | 'PREDICTION_ALREADY_JOINED'
  | 'INSUFFICIENT_AVAILABLE_BALANCE'

/**
 * 서버 거절 사유를 화면 문장으로. 화면 사전 검증과 문장을 맞춰 두면
 * "눌렀을 때 나오는 말"과 "서버가 되돌려준 말"이 달라 보이지 않는다.
 */
const BID_ERROR_MESSAGE: Record<BidErrorCode, string> = {
  INVALID_BID_AMOUNT: '입찰 금액이 올바르지 않아요',
  SELLER_CANNOT_BID: '판매자는 자기 방에 입찰할 수 없어요',
  AUCTION_NOT_FOUND: '경매를 찾을 수 없어요',
  AUCTION_NOT_LIVE: '지금은 입찰할 수 있는 상태가 아니에요',
  AUCTION_ALREADY_ENDED: '이미 마감된 경매예요 — 마감 판정은 서버 시각 기준이에요',
  BID_BELOW_RESERVE_PRICE: '하한가 미만은 접수되지 않아요',
  BID_NOT_HIGHER_THAN_PREVIOUS: '내 이전 입찰가보다 높은 금액만 가능해요',
  PREDICTION_ALREADY_JOINED: '이 방에서 예측 베팅에 참여해서 입찰할 수 없어요',
  INSUFFICIENT_AVAILABLE_BALANCE: '가용 거래 포인트가 부족해요 — 충전 후 입찰할 수 있어요',
}

/** 서버 오류 → 화면 문장. 코드가 없으면(네트워크 등) 일반 문구로 떨어진다. */
export function bidErrorMessage(error: unknown): string {
  const code = extractApiErrorCode(error)
  if (code && code in BID_ERROR_MESSAGE) return BID_ERROR_MESSAGE[code as BidErrorCode]
  return '입찰을 접수하지 못했어요 — 잠시 후 다시 시도해 주세요'
}

/** 서버가 "이미 예측에 참여했다"고 거절한 경우 — 화면 잠금을 서버 판정으로 되돌리는 신호 */
export function isPredictionAlreadyJoined(error: unknown): boolean {
  return extractApiErrorCode(error) === 'PREDICTION_ALREADY_JOINED'
}

/**
 * 입찰 제출.
 *
 * `idempotencyKey`는 **호출부가 만들어 재시도 때 같은 값을 다시 넘긴다.**
 * `bid.idempotency_key`가 NOT NULL UNIQUE라 키를 새로 만들면 네트워크 재시도가 중복 입찰이 된다.
 */
export async function submitBid(
  auctionId: number,
  amount: number,
  idempotencyKey: string,
  mockContext?: { previousBidAmount: number | null; availableBalance: number },
): Promise<BidResult> {
  if (isMockApi()) {
    return mockSubmitBid(
      auctionId,
      amount,
      mockContext?.previousBidAmount ?? null,
      mockContext?.availableBalance ?? 0,
    )
  }

  // 경로는 baseURL(`/api/v1`) 기준 상대경로다(shared/api 규약, `/v1` 프리픽스 없음) —
  // 이전의 `/v1/auctions/...`는 최종 URL이 `/api/v1/v1/...`가 되던 버그였다(목 모드에선 이 줄에 안 와서 안 드러남).
  const { data } = await http.post<BidResult>(
    `${AUCTIONS_PATH}/${auctionId}/bids`,
    { amount },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  )
  return data
}
