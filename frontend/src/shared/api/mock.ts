// 목 어댑터 스위치 (S15P11A704-59)
//
// ⚠️ **이 스위치가 덮는 범위는 이제 "아직 서버에 없는 것"뿐이다** (S15P11A704-504).
// 백엔드가 구현한 엔드포인트의 목 분기는 전부 걷어냈다 — 목이 남아 있으면 연동이 깨져도
// 화면이 멀쩡해서 **어긋난 걸 아무도 못 잡는다.** 그래서 스위치를 켜 두어도 아래는 실 호출이다:
//   auth · members · terms · uploads · rooms(ROOM 전체) · myAuctions · deals ·
//   입찰 제출(BID-06) · 예측 제출(PRED-01) · 거래 포인트 충전(PNT-01) · 정산 계좌(MEM-03)
//
// 아직 목으로 남은 것 — **서버에 해당 컨트롤러가 없다.** 지우면 화면이 죽으므로 남긴다:
//   지갑 조회·원장·환불 · 질문(Q&A) · 경매 결과 · 신고 · 리더보드 ·
//   입찰 연장/bid-flow/스냅샷 · 예측 결과 분포 · WebRTC 미디어 · 채팅 이력 · 콘솔 시연 상태
// 서버에 생기는 대로 같은 방식으로 지운다 (분기 삭제 → 스펙은 API 함수를 직접 스텁).
//
// 켜고 끄기: `VITE_API_MOCK=false`를 넣으면 남은 목까지 전부 실 호출이 된다(`.env.example` 참조).
// 기본값이 "켬"인 이유는 위 목록이 아직 서버에 없어서다 — 끄면 그 화면들이 곧바로 죽는다.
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
