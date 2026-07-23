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

/** 서버가 준 오류 코드 문자열. 네트워크 오류 등 코드가 없으면 null. */
export function extractApiErrorCode(error: unknown): string | null {
  const response = asRecord(asRecord(error)?.response)
  const data = asRecord(response?.data)
  if (!data) return null

  if (typeof data.code === 'string') return data.code

  const nested = asRecord(data.error)
  if (nested && typeof nested.code === 'string') return nested.code

  return null
}
