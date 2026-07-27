// WS-03 경매 상태 스냅샷 — GET /api/v1/auctions/{auctionId}/realtime-state
// 명세: 「최종(종합) 명세서」 > API 명세 테이블 > 경매 상태 스냅샷
//
// 이 화면(#action)이 스냅샷에서 쓰는 값은 넷이다.
//   - `myParticipationType` → 입찰↔예측 배타 잠금 복원 (S15P11A704-62, docs/03 §4-1)
//   - `myBidAmount`         → 내 입찰가 복원 (본인 값만, 미입찰이면 null)
//   - `bidCount` / `bidParticipantCount` → 비크리에서 공개 가능한 집계값
//
// ⚠️ 배치 메모: 스냅샷은 원래 소켓 재연결 절차(SUBSCRIBE receipt → 스냅샷 → 버퍼 재생)의 일부라
// 실소켓이 붙으면 FE2의 `features/live/socket/`으로 옮기는 것이 맞다. 지금 여기 있는 이유는
// 소켓 연동 전까지 #action(FE1)이 잠금 상태를 복원할 유일한 경로이기 때문이다.
// stateVersion 기반 버퍼 재생은 **구현하지 않았다** — 재생할 실시간 이벤트가 아직 없다.

import { http } from '@/shared/api/http'
import type { ParticipationType } from '@/shared/lib/participation'

/** 고정 공지 (CHAT — 표시는 FE2 ChatPanel 소관, 여기서는 통과만 시킨다) */
export interface PinnedNotice {
  messageId: string
  content: string
}

/** 명세 「경매 상태 스냅샷」의 결과 예시와 필드가 1:1 대응한다 */
export interface RealtimeState {
  /** 경매별 단조 증가 버전 — 이벤트 역전·누락 판정용 */
  stateVersion: number
  /** 경매 상태 문자열. 값 목록이 명세에 없다(예시는 "OPEN") */
  auctionStatus: string
  /** 마감 시각 (ISO 8601 문자열) */
  endAt: string
  remainingSeconds: number
  extendCount: number
  /** 누적 입찰 건수 */
  bidCount: number
  /** 입찰한 고유 회원 수 (상향 입찰 중복 제거) */
  bidParticipantCount: number
  viewerCount: number
  /** **본인** 최종 입찰가. 미입찰이면 null (비크리 — 타인 값은 오지 않는다) */
  myBidAmount: number | null
  /** 배타 잠금 복원 근거값 */
  myParticipationType: ParticipationType
  pinnedNotice: PinnedNotice | null
  amIMuted: boolean
}

/**
 * 스냅샷 조회. 인증 불필요(명세: 인증 No)지만 `myBidAmount`·`myParticipationType`은
 * 토큰이 실린 경우에만 본인 값이 채워진다.
 */
export async function fetchRealtimeState(auctionId: number): Promise<RealtimeState> {
  const { data } = await http.get<RealtimeState>(`/v1/auctions/${auctionId}/realtime-state`)
  return data
}
