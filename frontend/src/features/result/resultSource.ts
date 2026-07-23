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
import {
  mockAuctionResult,
  mockMyPrediction,
  mockPredictionResults,
  type MyPredictionFixture,
} from '@/mocks/resultFixtures'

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
 * 내 예측(예측가·스테이크).
 *
 * ⚠️ **조회 엔드포인트가 명세에 없다.** PRED-02는 밴드 집계만 주고 개인 예측은 공개하지 않는다.
 * 본인 데이터라 비공개 원칙(규칙 6)에 걸리는 값이 아닌데도 경로가 비어 있어서,
 * 목 모드에서만 값을 채우고 실 API 모드에서는 카드를 접는다. 후속 이슈로 뗀다.
 */
export async function loadMyPrediction(): Promise<MyPredictionFixture | null> {
  if (isMockApi()) {
    await mockDelay(120)
    return mockMyPrediction()
  }
  return null
}

/**
 * "아직 결과가 확정되지 않았다"인지.
 *
 * ⚠️ 「경매 결과 조회」는 "결과 확정 전에는 조회할 수 없다"고만 하고 **상태 코드도 오류 코드도 주지 않는다.**
 * PRED-02가 같은 상황에 `409 PREDICTION_RESULT_NOT_AVAILABLE`을 쓰므로 그 모양을 기준으로 삼고,
 * 코드가 없으면 409/425 상태로도 판정한다. 규격이 확정되면 이 함수만 고치면 된다.
 */
export function isResultNotReady(error: unknown): boolean {
  const code = extractApiErrorCode(error)
  if (code !== null) {
    return code.includes('NOT_AVAILABLE') || code.includes('NOT_READY') || code.includes('SETTLING')
  }
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  return status === 409 || status === 425
}
