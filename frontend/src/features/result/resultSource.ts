// 결과 화면 데이터 소스 (S15P11A704-67·68·69).
//
// HTTP는 전부 `shared/api`의 함수를 거친다 (AGENTS.md 규칙 8) — 여기서 fetch/axios를 직접 부르지 않는다.
// 이 모듈이 하는 일은 둘뿐이다.
//   ① 목 모드일 때 `mocks/resultFixtures.ts`의 시나리오를 대신 돌려준다.
//      (`shared/api/results.ts`의 목 분기는 낙찰 한 장뿐이라 4분기·3분기를 확인할 수 없고,
//       `shared/api/**`에는 이 MR에서 새 파일을 만들지 않기로 했다.)
//   ② "결과 확정 전"을 화면이 구분할 수 있게 오류 코드를 판정한다.

import { extractApiErrorCode } from '@/shared/lib/apiError'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { getAuctionResult, type AuctionResultResponse } from '@/shared/api/results'
import { getPredictionResults, type PredictionResultsResponse } from '@/shared/api/predictions'
import { mockAuctionResult, mockPredictionResults } from '@/mocks/resultFixtures'

/** DEAL-06·08 결과 조회 */
export async function loadAuctionResult(auctionId: number): Promise<AuctionResultResponse> {
  if (isMockApi()) {
    await mockDelay()
    return mockAuctionResult(auctionId)
  }
  return getAuctionResult(auctionId)
}

/** PRED-02 밴드 분포. 종료 + 예측 정산 완료 후에만 열린다 — 화면당 1회만 부른다 */
export async function loadPredictionResults(auctionId: number): Promise<PredictionResultsResponse> {
  if (isMockApi()) {
    await mockDelay(420)
    return mockPredictionResults(auctionId)
  }
  return getPredictionResults(auctionId)
}

/**
 * "아직 결과가 확정되지 않았다"인지.
 *
 * 「경매 결과 조회」에 오류 응답 표가 생겨(2026-07-25 확인) `409 PREDICTION_RESULT_NOT_AVAILABLE`로
 * 확정됐다 — PRED-02와 같은 코드다. 코드 없는 응답 대비 409/425 폴백은 남겨 둔다:
 * 해당 문서가 아직 `작성 중`이라 값이 더 늘어날 수 있다.
 */
export function isResultNotReady(error: unknown): boolean {
  const code = extractApiErrorCode(error)
  if (code !== null) {
    return code.includes('NOT_AVAILABLE') || code.includes('NOT_READY') || code.includes('SETTLING')
  }
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  return status === 409 || status === 425
}
