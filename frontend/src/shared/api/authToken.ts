// Access Token 보관소 (S15P11A704-58)
//
// 명세 근거 (MEM-01):
// - `POST /api/v1/auth/oauth2/token` 응답 본문으로 Access Token을 받고, Refresh Token은 HttpOnly 쿠키다.
//   → 즉 **FE가 직접 들고 있어야 하는 토큰은 Access Token 하나뿐**이다.
// - `POST /api/v1/auth/logout` 규칙: "프론트는 응답 후 보관 중인 Access Token을 제거한다."
//
// ⚠️ 보관 위치 결정: 현재는 `localStorage`다 (새로고침 후에도 세션이 유지돼야 하는데,
//    부팅 시 조용히 refresh를 돌리는 흐름이 아직 없기 때문). XSS에 노출되는 선택이므로
//    "메모리 보관 + 부팅 시 refresh 1회"로 바꾸는 편이 안전하다 — 별도 이슈로 분리 대상.
//    바꿀 때 고칠 곳은 이 파일뿐이고, 나머지 코드는 아래 4개 함수만 쓴다.

const STORAGE_KEY = 'bidlive.accessToken'

let accessToken: string | null = null
let restoredFromStorage = false

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    // 사파리 프라이빗 모드 등에서 접근 자체가 던진다 — 메모리 보관으로 폴백
    return null
  }
}

/** 현재 Access Token. 없으면 null (비로그인 또는 만료 후 정리됨) */
export function getAccessToken(): string | null {
  if (!restoredFromStorage) {
    restoredFromStorage = true
    accessToken = storage()?.getItem(STORAGE_KEY) ?? null
  }
  return accessToken
}

/** 로그인·재발급 성공 시 저장. null을 넣으면 삭제와 같다. */
export function setAccessToken(token: string | null): void {
  restoredFromStorage = true
  accessToken = token
  const store = storage()
  if (!store) return
  if (token === null) store.removeItem(STORAGE_KEY)
  else store.setItem(STORAGE_KEY, token)
}

export function clearAccessToken(): void {
  setAccessToken(null)
}

/** 세션이 끊어졌을 때 실행할 처리 (로그아웃 상태 반영·로그인 화면 이동 등) */
export type AuthFailureHandler = () => void

const authFailureHandlers = new Set<AuthFailureHandler>()

/**
 * 401 → refresh 재시도까지 실패했을 때 호출될 핸들러를 등록한다.
 * 스토어(`stores/auth.ts`)가 앱 부팅 시 `onAuthFailure(() => auth.logout())`처럼 붙이는 것을 의도한다.
 * @returns 등록 해제 함수
 */
export function onAuthFailure(handler: AuthFailureHandler): () => void {
  authFailureHandlers.add(handler)
  return () => authFailureHandlers.delete(handler)
}

/**
 * 세션 종료를 알린다 — 토큰을 먼저 지우고 핸들러를 부른다.
 * 핸들러 하나가 던져도 나머지는 실행되어야 하므로 개별로 감싼다.
 */
export function reportAuthFailure(): void {
  clearAccessToken()
  for (const handler of authFailureHandlers) {
    try {
      handler()
    } catch (error) {
      console.error('[api] onAuthFailure 핸들러에서 예외가 발생했다', error)
    }
  }
}
