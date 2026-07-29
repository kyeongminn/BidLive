// BID 입찰 API (S15P11A704-59)
//
// 명세 근거
// - 금액 직접 입력 입찰: POST /api/v1/auctions/{auctionId}/bids        (BID-06, `Idempotency-Key` 헤더)
// - 판매자 방송 연장:    POST /api/v1/auctions/{auctionId}/extensions  (BID-03, 본문 없음·항상 5분)
// - 입찰 흐름 그래프:    GET  /api/v1/auctions/{auctionId}/bid-flow    (BID-08, ENDED에서만)
// - 경매 상태 스냅샷:    GET  /api/v1/auctions/{auctionId}/realtime-state (WS-03)
//
// AGENTS.md 규칙 6(비크리 비공개): 입찰 REST 응답에는 **본인 금액과 홀드 정보만** 들어온다.
// 타인 금액·최고가·2등가·순위는 종료 후 `bid-flow`/결과 조회에서만, 그것도 마스킹된 채로 온다.

import { http } from '@/shared/api/http'
import { idempotent, newRequestId } from '@/shared/api/idempotency'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { mockSubmitBid } from '@/mocks/liveActions'
import type { Id, IsoDateTime } from '@/shared/api/types'

export const AUCTIONS_PATH = '/auctions'

// ── 입찰 (BID-06) ──

export interface PlaceBidRequest {
  /** 사용자가 새로 제출하는 최종 입찰 금액. 하한가 이상 + 기존 본인 입찰가 초과여야 한다 */
  amount: number
}

export interface PlaceBidResponse {
  auctionId: Id
  myBidAmount: number
  /** 첫 입찰이면 null (상향 입찰이면 직전 금액) */
  previousBidAmount: number | null
  /** 이번 요청으로 **추가** 홀드된 금액 (상향 차액) */
  additionalHoldAmount: number
  totalHeldAmount: number
  /** 홀드 반영 후 남은 가용 거래 포인트 */
  availableBalance: number
  submittedAt: IsoDateTime
}

/**
 * 목 모드에서만 쓰는 화면 상태. 실 모드에서는 **무시된다** — 서버가 직접 아는 값이다.
 *
 * 목이 이걸 받아야 직전 입찰가·잔액이 반영된 응답을 만들 수 있고, 그래야 상향 입찰과
 * 홀드 차감이 시연에서 실제처럼 움직인다. 없이 만들면 매번 첫 입찰로 보이고
 * 잔액이 고정 상수에서 깎여 화면 숫자가 지갑과 어긋난다.
 */
export interface BidMockContext {
  previousBidAmount: number | null
  availableBalance: number
}

// ── 연장 (BID-03) ──

export interface ExtendAuctionResponse {
  auctionId: Id
  previousEndAt: IsoDateTime
  endAt: IsoDateTime
  /** `auction_room.extension_count BETWEEN 0 AND 3` */
  extensionCount: number
  remainingExtensions: number
}

// ── 입찰 흐름 (BID-08) ──

/**
 * 본인 행을 가리키는 `bidderLabel` 값.
 *
 * 화면 여러 곳이 이 문자열로 "내 입찰"을 골라내고, 그중 하나는 정산 카드의 홀드 금액으로
 * 직결된다. 리터럴을 흩어 두면 서버가 표기를 바꿨을 때 타입 에러 없이 금액만 조용히 틀리므로
 * 한 곳에서만 정의한다.
 */
export const MY_BID_LABEL = '나'

export interface MaskedBidEntry {
  /** 서버가 마스킹한 라벨. 본인 행은 `MY_BID_LABEL`로 내려온다 */
  bidderLabel: string
  amount: number
  submittedAt: IsoDateTime
}

export interface BidFlowResponse {
  auctionId: Id
  reservePrice: number
  finalPrice: number | null
  items: MaskedBidEntry[]
}

// ── 실시간 스냅샷 (WS-03) ──

/** 재접속 후 §4-1 배타 잠금 상태를 복원하는 근거값 */
export type ParticipationType = 'NONE' | 'BID' | 'PREDICTION'

export interface PinnedNotice {
  messageId: string
  content: string
}

export interface RealtimeStateSnapshot {
  /** 경매별 단조 증가 버전. 소켓 이벤트와 대조해 역전·누락을 걸러낸다 */
  stateVersion: number
  /**
   * ⚠️ 명세 내부 불일치: 목록 API의 `status`는 `WAITING|LIVE|ENDED`인데
   * 이 문서의 예시만 `"OPEN"`이다. 값 집합이 확정될 때까지 좁히지 않는다.
   */
  auctionStatus: string
  /** 서버 권위 마감 시각 (BID-05) */
  endAt: IsoDateTime | null
  remainingSeconds: number
  extendCount: number
  bidCount: number
  /** 고유 회원 수 — 상향 입찰은 한 명으로 집계한다 */
  bidParticipantCount: number
  /** 고유 사용자 수가 아니라 활성 STOMP 세션 수다 (멀티탭이면 중복) */
  viewerCount: number
  /** 본인 값만. 미입찰이면 null */
  myBidAmount: number | null
  myParticipationType: ParticipationType
  pinnedNotice: PinnedNotice | null
  amIMuted: boolean
}

// ── 엔드포인트 ──

/**
 * BID-06 입찰 제출. **이 엔드포인트의 유일한 구현이다** (S15P11A704-395).
 *
 * 화면 문장 매핑과 배타 잠금 판정은 `features/bid/api.ts`가 갖는다 — 계약·경로·목은 여기,
 * 표현은 거기로 나눈다. 예전에는 양쪽에 제출 함수가 하나씩 있었고 화면이 쓰는 쪽만
 * 경로가 틀려서(`/api/v1/v1/...`) 실 모드에서 404였다.
 *
 * @param idempotencyKey 재시도 시 **같은 키를 다시 넘겨야** 중복 입찰이 되지 않는다.
 *                       생략하면 새 UUID를 만든다(= 최초 시도).
 * @param mockContext 목 모드 전용. 실 모드에서는 쓰이지 않는다.
 */
export async function placeBid(
  auctionId: Id,
  request: PlaceBidRequest,
  idempotencyKey: string = newRequestId(),
  mockContext?: BidMockContext,
): Promise<PlaceBidResponse> {
  if (isMockApi()) {
    // 컨텍스트 없이 부르면 직전 입찰가·잔액을 모른 채 응답을 만든다 — 매번 첫 입찰로 보이고
    // 잔액이 지갑과 어긋난다. 조용히 넘기면 시연 도중에야 드러나므로 개발 중에 티를 낸다.
    if (mockContext === undefined) {
      console.warn('[api/bids] 목 모드인데 mockContext가 없다 — 직전 입찰가·잔액이 화면과 어긋난다')
    }
    return mockSubmitBid(
      auctionId,
      request.amount,
      mockContext?.previousBidAmount ?? null,
      mockContext?.availableBalance ?? 0,
    )
  }
  // 경로는 baseURL(`/api/v1`) 기준 상대경로다 — `/v1`을 또 붙이면 `/api/v1/v1/...`가 된다(394).
  const { data } = await http.post<PlaceBidResponse>(
    `${AUCTIONS_PATH}/${auctionId}/bids`,
    request,
    idempotent(idempotencyKey),
  )
  return data
}

/** BID-03 방송 5분 연장 (판매자 전용, 최대 3회, 남은 시간 1분 이상일 때만) */
export async function extendAuction(auctionId: Id): Promise<ExtendAuctionResponse> {
  if (isMockApi()) {
    await mockDelay(250)
    const now = Date.now()
    return {
      auctionId,
      previousEndAt: new Date(now + 60_000).toISOString(),
      endAt: new Date(now + 360_000).toISOString(),
      extensionCount: 1,
      remainingExtensions: 2,
    }
  }
  const { data } = await http.post<ExtendAuctionResponse>(
    `${AUCTIONS_PATH}/${auctionId}/extensions`,
  )
  return data
}

/** BID-08 종료된 경매의 마스킹된 전체 입찰 흐름. 진행 중에는 제공되지 않는다 */
export async function getBidFlow(auctionId: Id): Promise<BidFlowResponse> {
  if (isMockApi()) {
    await mockDelay()
    return {
      auctionId,
      reservePrice: 50_000,
      finalPrice: 74_000,
      items: [
        { bidderLabel: '김**', amount: 62_000, submittedAt: new Date().toISOString() },
        { bidderLabel: '나', amount: 82_000, submittedAt: new Date().toISOString() },
      ],
    }
  }
  const { data } = await http.get<BidFlowResponse>(`${AUCTIONS_PATH}/${auctionId}/bid-flow`)
  return data
}

/**
 * WS-03 서버 권위 스냅샷.
 * 재접속 절차: SUBSCRIBE(receipt) → 이벤트 버퍼링 → 이 스냅샷 조회 →
 * `event.stateVersion <= snapshot.stateVersion`인 버퍼 이벤트 폐기 → 큰 버전만 오름차순 적용.
 */
export async function getRealtimeState(auctionId: Id): Promise<RealtimeStateSnapshot> {
  if (isMockApi()) {
    await mockDelay(150)
    return {
      stateVersion: 1,
      auctionStatus: 'LIVE',
      endAt: new Date(Date.now() + 300_000).toISOString(),
      remainingSeconds: 300,
      extendCount: 0,
      bidCount: 0,
      bidParticipantCount: 0,
      viewerCount: 1,
      myBidAmount: null,
      myParticipationType: 'NONE',
      pinnedNotice: null,
      amIMuted: false,
    }
  }
  const { data } = await http.get<RealtimeStateSnapshot>(
    `${AUCTIONS_PATH}/${auctionId}/realtime-state`,
  )
  return data
}
