// ROOM-07 대기방 목 데이터 (S15P11A704-64).
//
// **FE2의 실 연동 전까지만 쓰는 임시 파일이다** (docs/03 §7의 목 드라이버와 같은 역할).
// 파일명을 `waiting`으로 시작시킨 것은 같은 시기에 진행되는 다른 작업과 파일이 겹치지 않게 하기 위해서다.

import { ApiError } from '@/shared/api/errors'

/**
 * 시연용 join 실패.
 *
 * 목 어댑터(`shared/api/rooms.ts`)의 `joinAuctionRoom`은 항상 `WAITING`을 돌려주도록 돼 있어
 * `ROOM_ACCESS_DENIED`·`AUCTION_ALREADY_ENDED` 분기를 화면에서 확인할 방법이 없다.
 * 그 파일은 이 작업의 소유 범위 밖이라, 대신 여기서 같은 모양의 오류를 만들어 준다.
 * 화면은 실제 실패와 **같은 경로**(`ApiError` → 코드 분기)로 처리하므로 분기 자체는 진짜다.
 */
export function makeMockJoinError(code: string, status: number): ApiError {
  return new ApiError('시연용 목 오류입니다', { status, code })
}
