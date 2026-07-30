// 서버 오류 코드 추출 유틸.
//
// 백엔드 명세(「금액 직접 입력 입찰」 등)는 오류를 HTTP 상태 + 코드 문자열로 정의하지만
// **오류 바디의 래핑 형태는 명세에 없다.** 그래서 흔한 두 모양을 모두 받아들인다:
//   { "code": "BID_BELOW_RESERVE_PRICE", "message": "..." }
//   { "error": { "code": "BID_BELOW_RESERVE_PRICE", ... } }
// 확정되면 이 함수 하나만 고치면 된다 (호출부는 코드 문자열만 본다).
//
// axios를 직접 import하지 않는다 — AGENTS.md 규칙 8은 HTTP 호출을 http.ts로 제한하고,
// 여기서는 던져진 값의 모양만 좁히면 충분하다.

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

/**
 * 서버가 준 오류 코드 문자열. 네트워크 오류 등 코드가 없으면 null.
 *
 * ⚠️ **먼저 `ApiError`를 본다.** `shared/api/http.ts`의 인터셉터가 모든 실패를
 * `Promise.reject(toApiError(error))`로 감싸므로, 화면에 도달하는 값에는 **`response`가 없다.**
 * 아래 raw axios 분기만 있던 동안 이 함수는 **항상 null을 돌려주고 있었고**, 그래서
 * 입찰 거절 사유·예측 배타 잠금·결과 확정 전 판정이 전부 일반 오류로 뭉개졌다.
 * 목 모드에서는 서버 코드가 올 일이 없어 드러나지 않았다 (S15P11A704-511).
 */
export function extractApiErrorCode(error: unknown): string | null {
  const wrapped = asRecord(error)
  if (wrapped && typeof wrapped.code === 'string') return wrapped.code

  // 인터셉터를 거치지 않은 raw axios 오류도 받아 둔다 (테스트·직접 호출 경로)
  const response = asRecord(wrapped?.response)
  const data = asRecord(response?.data)
  if (!data) return null

  if (typeof data.code === 'string') return data.code

  const nested = asRecord(data.error)
  if (nested && typeof nested.code === 'string') return nested.code

  return null
}

/** HTTP 상태. `ApiError.status`와 raw axios의 `response.status`를 모두 받는다 */
export function extractApiErrorStatus(error: unknown): number | null {
  const wrapped = asRecord(error)
  if (typeof wrapped?.status === 'number') return wrapped.status
  const response = asRecord(wrapped?.response)
  return typeof response?.status === 'number' ? response.status : null
}
