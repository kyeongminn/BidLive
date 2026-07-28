// 목 어댑터 스위치 (S15P11A704-59)
//
// 백엔드가 붙기 전까지 각 API 함수는 목 응답을 돌려준다. 연동 시 바꾸는 것은 **함수 내부의 분기 한 줄**뿐이고
// 시그니처·타입은 그대로 남는다.
//
// 켜고 끄기: `VITE_API_MOCK=false`를 넣으면 실제 HTTP 호출로 전환된다(`.env.example`에 항목이 있다).
// 기본값이 "켬"인 이유는 백엔드가 아직 없어서다 — 서버가 뜨면 `.env.local`에 한 줄 넣어 끈다.
// ⚠️ `VITE_API_BASE_URL`은 이 스위치가 아니다. 베이스 URL이 채워져 있어도 목은 계속 목이다 —
//    둘을 섞어 판정하면 한 화면에서 목과 실 응답이 섞인다(S15P11A704-394).

import type { CursorPage, CursorPageQuery } from '@/shared/api/types'

export function isMockApi(): boolean {
  const flag = import.meta.env.VITE_API_MOCK
  return String(flag ?? '').toLowerCase() !== 'false'
}

/** 목 응답에도 네트워크 지연을 흉내 낸다 — 로딩 상태 UI가 실제로 보여야 하기 때문 */
export function mockDelay(ms = 300): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 배열을 커서 페이지 응답으로 감싼다.
 * 목 커서는 "다음 시작 인덱스"를 문자열로 담은 것이고, 실제 서버 커서는 불투명 값이다 —
 * 프론트는 어느 쪽이든 해석하지 않고 그대로 되돌려 보낸다.
 */
export function mockCursorPage<T>(
  all: T[],
  query: CursorPageQuery = {},
  defaultSize = 20,
): CursorPage<T> {
  const size = query.size ?? defaultSize
  const start = Number(query.cursor ?? '0')
  const offset = Number.isFinite(start) && start > 0 ? start : 0
  const items = all.slice(offset, offset + size)
  const nextOffset = offset + items.length
  const hasNext = nextOffset < all.length
  return { items, nextCursor: hasNext ? String(nextOffset) : null, hasNext }
}
