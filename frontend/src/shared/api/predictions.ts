// PRED 낙찰가 예측 베팅 API (S15P11A704-59)
//
// 명세 근거
// - 베팅 접수:      POST /api/v1/auctions/{auctionId}/predictions        (PRED-01)
// - 결과 분포 조회: GET  /api/v1/auctions/{auctionId}/prediction-results (PRED-02, 종료 후에만)
//
// AGENTS.md 규칙 7: 금액 직접 입력 + 스테이크, 오차율 고정 배당(×5/×3/×1, 미적중 ×0).
// "구간(bucket) 선택"·"실시간 분포"는 폐기된 구 설계다 —
// 명세도 진행 중 조회 시 `409 PREDICTION_RESULT_NOT_AVAILABLE`로 막는다.

import { http } from '@/shared/api/http'
import { newRequestId } from '@/shared/api/idempotency'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { AUCTIONS_PATH } from '@/shared/api/bids'
import { mockDailyLeaderboard } from '@/mocks/leaderboard'
import { mockSubmitPrediction } from '@/mocks/liveActions'
import type { CursorPageQuery, Id, IsoDateTime } from '@/shared/api/types'

// ── 베팅 접수 (PRED-01) ──

export interface SubmitPredictionRequest {
  /** `prediction.predicted_price > 0` — 구간·상한·프리셋 없음 */
  predictedPrice: number
  /** `prediction.stake_amount > 0` — 베팅 포인트. 가용 잔액 이하여야 한다 */
  stakeAmount: number
  /**
   * 중복 요청 방지 키. 입찰(BID-06)은 헤더인데 예측은 **본문 필드**다 — 명세 그대로 유지한다.
   * 재시도 시 같은 값을 재사용해야 중복 베팅이 되지 않는다.
   */
  clientRequestId: string
}

/** 명세 예시에는 `PLACED`만 등장한다 */
export type PredictionStatus = string

export interface SubmitPredictionResponse {
  predictionId: Id
  auctionId: Id
  predictedPrice: number
  stakeAmount: number
  status: PredictionStatus
  submittedAt: IsoDateTime
}

// ── 결과 분포 (PRED-02) ──

/** 낙찰가 대비 오차율 밴드 */
export type PredictionBand = 'WITHIN_1' | 'WITHIN_3' | 'WITHIN_5' | 'MISS'

/** `prediction_result.reward_multiplier IN (0, 1, 3, 5)` */
export type PredictionRewardMultiplier = 0 | 1 | 3 | 5

/**
 * 밴드별 고정 배수. 명세 「예측 고정 배당 정산」(PRED-03) 비고가 단일 소스다:
 * "1% 이내 ×5, 3% 이내 ×3, 5% 이내 ×1, 그 외 0"
 * — `docs/04` §6.3이 미확인으로 남겨 둔 밴드 경계값(1%/3%/5%)의 답이다.
 */
export const PREDICTION_BAND_MULTIPLIER: Record<PredictionBand, PredictionRewardMultiplier> = {
  WITHIN_1: 5,
  WITHIN_3: 3,
  WITHIN_5: 1,
  MISS: 0,
}

export interface PredictionBandResult {
  band: PredictionBand
  participantCount: number
  multiplier: PredictionRewardMultiplier
  /** 해당 밴드 참여자에게 지급된 합계 */
  totalPayoutAmount: number
}

/** 명세 예시에는 `COMPLETED`만 등장한다. 유찰 전액 환불 케이스의 값은 미확인 */
export type PredictionSettlementStatus = string

export interface PredictionResultsResponse {
  auctionId: Id
  settlementStatus: PredictionSettlementStatus
  bands: PredictionBandResult[]
}

// ── 엔드포인트 ──

/**
 * PRED-01 예측 베팅 제출. **이 엔드포인트의 유일한 구현이다** (S15P11A704-395).
 * 방당 1회뿐이고, 같은 방에서 입찰한 사용자는 참여할 수 없다(배타).
 *
 * 화면 문장 매핑과 배타 잠금 판정은 `features/prediction/api.ts`가 갖는다.
 *
 * @param clientRequestId 재시도 시 같은 값을 넘긴다. 생략하면 새로 만든다(= 최초 시도).
 *   방당 1회 제약이 있어 **재시도에 키를 새로 만들면 "이미 베팅함" 거절로 바뀐다.**
 */
export async function submitPrediction(
  auctionId: Id,
  request: Omit<SubmitPredictionRequest, 'clientRequestId'>,
  clientRequestId: string = newRequestId(),
): Promise<SubmitPredictionResponse> {
  const body: SubmitPredictionRequest = { ...request, clientRequestId }

  if (isMockApi()) {
    return mockSubmitPrediction(auctionId, body.predictedPrice, body.stakeAmount)
  }

  // 경로는 baseURL(`/api/v1`) 기준 상대경로다 — `/v1`을 또 붙이면 `/api/v1/v1/...`가 된다(394).
  const { data } = await http.post<SubmitPredictionResponse>(
    `${AUCTIONS_PATH}/${auctionId}/predictions`,
    body,
  )
  return data
}

/**
 * PRED-02 오차 밴드별 결과 분포. **경매 종료 + 예측 정산 완료 후에만** 열린다.
 * 진행 중 호출은 409 `PREDICTION_RESULT_NOT_AVAILABLE`이며, 라이브 화면에서 부르면 안 된다.
 */
export async function getPredictionResults(auctionId: Id): Promise<PredictionResultsResponse> {
  if (isMockApi()) {
    await mockDelay()
    return {
      auctionId,
      settlementStatus: 'COMPLETED',
      bands: [
        { band: 'WITHIN_1', participantCount: 2, multiplier: 5, totalPayoutAmount: 2_500 },
        { band: 'WITHIN_3', participantCount: 5, multiplier: 3, totalPayoutAmount: 4_200 },
        { band: 'WITHIN_5', participantCount: 3, multiplier: 1, totalPayoutAmount: 900 },
        { band: 'MISS', participantCount: 8, multiplier: 0, totalPayoutAmount: 0 },
      ],
    }
  }
  const { data } = await http.get<PredictionResultsResponse>(
    `${AUCTIONS_PATH}/${auctionId}/prediction-results`,
  )
  return data
}

// ── PRED-05 일일 낙찰가 예측 리더보드 ──
//
// 명세 「일일 낙찰가 예측 리더보드 조회」: 당일 **정산된** 예측만 집계하고
// `payoutRate = totalPayoutPoints ÷ totalStakedPoints × 100`으로 순위를 매긴다.
// 진행 중·취소·유찰 환불 건과 스테이크 0인 사용자는 제외된다 — 순위 계산은 전적으로 서버 몫이다.
//
// 비고: 홈은 `size=10`, 마이페이지는 커서 페이지로 쓴다(기본 20, 최대 100).

export const LEADERBOARD_PATH = '/predictions/leaderboards/daily'

export interface LeaderboardEntry {
  rank: number
  nickname: string
  /** 그날 정산이 끝난 예측 건수 */
  settledPredictionCount: number
  totalStakedPoints: number
  totalPayoutPoints: number
  /** 이미 100을 곱한 수익률(%). 400.0이면 스테이크의 4배를 받았다는 뜻 */
  payoutRate: number
}

export interface LeaderboardQuery extends CursorPageQuery {
  /** `YYYY-MM-DD`. 생략하면 Asia/Seoul 기준 오늘 */
  date?: string
}

export interface DailyLeaderboardResponse {
  rankingDate: string
  calculatedAt: IsoDateTime
  items: LeaderboardEntry[]
  /** 내가 집계 대상이 아니면 null (그날 정산된 예측이 없거나 스테이크가 0) */
  myRank: LeaderboardEntry | null
  nextCursor: string | null
  hasNext: boolean
}

/** PRED-05 일일 리더보드 — 순위·수익률 계산은 서버가 끝낸 값을 그대로 쓴다 */
export async function getDailyLeaderboard(
  query: LeaderboardQuery = {},
): Promise<DailyLeaderboardResponse> {
  if (isMockApi()) {
    await mockDelay()
    return mockDailyLeaderboard()
  }
  const { data } = await http.get<DailyLeaderboardResponse>(LEADERBOARD_PATH, { params: query })
  return data
}
