// 시연용 더미 방 카드 (프론트 전용).
//
// ⚠️ **이것은 `shared/api/mock.ts` 스위치 밖의 가짜다.** 그 파일이 "스위치 밖 가짜는 목록만 보고
// 나머지는 진짜로 읽는 사람을 속인다"며 없앤 것과 같은 종류이고, 실제로 홈 히어로의 방 id 하드코딩을
// 걷어낸 적이 있다(S15P11A704-507). 그럼에도 다시 두는 이유는 하나다 — **시연 때 목록이 비면
// 화면 자체를 보여줄 수 없어서**다. 목 모드와 무관하게(실 API로 붙어도) 뜬다.
//
// 속이지 않기 위한 장치 셋을 반드시 함께 유지한다.
//   ① 진짜 방이 **항상 앞**이다. 더미는 뒤에만 붙는다 (`withDemoRooms`).
//   ② 누르면 방으로 들어가지 않고 「시연용 더미 데이터입니다」 안내만 뜬다 (`DemoRoomNotice.vue`).
//   ③ `auctionId`가 음수라 실 데이터와 절대 겹치지 않고, 라우팅에 쓰이면 즉시 티가 난다.
//
// **끄는 법**: 아래 `DEMO_ROOMS_ENABLED`를 false로 두면 전부 사라진다. 시연이 끝나면 이 파일째
// 지우는 것이 맞다 — 남겨 두면 위 ①~③이 언젠가 조용히 무너진다.

import type { AuctionRoomSummary } from '@/stores/room'

/** 시연 더미 노출 스위치. 끄면 목록·홈이 실 데이터만 보여준다 */
export const DEMO_ROOMS_ENABLED = true

/**
 * 더미 판별. 실 서버 `auction_room_id`는 항상 양수라 음수면 더미다.
 * 카드 클릭 핸들러가 라우팅 전에 이걸로 갈라낸다.
 */
export function isDemoRoom(room: AuctionRoomSummary): boolean {
  return room.auctionId < 0
}

/** 지금부터 n분 뒤 ISO. 더미 카드의 남은 시간이 매번 그럴듯하게 보이도록 조회 시점 기준으로 만든다 */
function inMinutes(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString()
}

/**
 * 진행 중(LIVE) 더미 4건.
 *
 * `endAt`을 조회 시점 기준으로 만드는 이유: 고정 시각을 박아 두면 시연 중에 「마감 -3:21」 같은
 * 음수가 뜬다. 카운트다운은 서버 권위 값을 표시만 하는 규칙(규칙 5)이라 화면 쪽에 예외를 둘 수 없어,
 * 값 자체를 미래로 만든다.
 */
export function demoLiveRooms(): AuctionRoomSummary[] {
  return [
    {
      auctionId: -1,
      title: '키크론 Q1 Pro 커스텀 (게이트론 저소음 적축)',
      thumbnailUrl: null,
      categoryCode: 'ELECTRONICS',
      sellerNickname: '서연***',
      reservePrice: 180_000,
      bidCount: 12,
      predictionParticipantCount: 31,
      scheduledAt: null,
      endAt: inMinutes(7),
      soldPrice: null,
      endedAt: null,
      status: 'LIVE',
      viewerCount: 48,
    },
    {
      auctionId: -2,
      title: '라이카 M6 필름 카메라 (1984년식, 정품 박스)',
      thumbnailUrl: null,
      categoryCode: 'HOBBY',
      sellerNickname: '도현***',
      reservePrice: 2_400_000,
      bidCount: 27,
      predictionParticipantCount: 88,
      scheduledAt: null,
      endAt: inMinutes(14),
      soldPrice: null,
      endedAt: null,
      status: 'LIVE',
      viewerCount: 132,
    },
    {
      auctionId: -3,
      title: '나이키 x 사카이 LD 와플 270mm 미착용',
      thumbnailUrl: null,
      categoryCode: 'FASHION',
      sellerNickname: '지우***',
      reservePrice: 210_000,
      bidCount: 6,
      predictionParticipantCount: 19,
      scheduledAt: null,
      endAt: inMinutes(23),
      soldPrice: null,
      endedAt: null,
      status: 'LIVE',
      viewerCount: 21,
    },
    {
      auctionId: -4,
      title: '허먼밀러 에어론 리마스터드 B사이즈',
      thumbnailUrl: null,
      categoryCode: 'FURNITURE',
      sellerNickname: '민준***',
      reservePrice: 950_000,
      bidCount: 41,
      predictionParticipantCount: 64,
      scheduledAt: null,
      endAt: inMinutes(38),
      soldPrice: null,
      endedAt: null,
      status: 'LIVE',
      viewerCount: 76,
    },
  ]
}

/** 시작 예정(WAITING) 더미 2건 */
export function demoWaitingRooms(): AuctionRoomSummary[] {
  return [
    {
      auctionId: -5,
      title: '아이패드 프로 11 M4 256GB (애플케어 잔여)',
      thumbnailUrl: null,
      categoryCode: 'ELECTRONICS',
      sellerNickname: '하은***',
      reservePrice: 1_150_000,
      bidCount: 0,
      predictionParticipantCount: 0,
      scheduledAt: inMinutes(45),
      endAt: null,
      soldPrice: null,
      endedAt: null,
      status: 'WAITING',
      viewerCount: 9,
    },
    {
      auctionId: -6,
      title: '무라카미 다카시 판화 (에디션 넘버 있음)',
      thumbnailUrl: null,
      categoryCode: 'HOBBY',
      sellerNickname: '수아***',
      reservePrice: 3_800_000,
      bidCount: 0,
      predictionParticipantCount: 0,
      scheduledAt: inMinutes(120),
      endAt: null,
      soldPrice: null,
      endedAt: null,
      status: 'WAITING',
      viewerCount: 4,
    },
  ]
}

/**
 * 실 목록 **뒤에** 같은 상태의 더미를 붙인다.
 *
 * **진짜 방이 언제나 앞이다** — 이 순서가 이 기능의 유일한 안전장치다. 앞에 끼우면 새로 만든
 * 방이 더미에 밀려 안 보이고, 그건 시연 중에 가장 나쁘게 실패하는 방식이다.
 *
 * `status`가 없으면(전체 탭) LIVE·WAITING 둘 다 붙인다. `ENDED`에는 붙이지 않는다 — 끝난 방
 * 카드는 낙찰가·종료 시각을 말하는 자리라 가짜를 두면 결과 화면과 이어지지 않는다.
 */
export function withDemoRooms(
  rooms: readonly AuctionRoomSummary[],
  status?: 'LIVE' | 'WAITING' | 'ENDED',
): AuctionRoomSummary[] {
  if (!DEMO_ROOMS_ENABLED) return [...rooms]
  if (status === 'ENDED') return [...rooms]
  const demo =
    status === 'LIVE'
      ? demoLiveRooms()
      : status === 'WAITING'
        ? demoWaitingRooms()
        : [...demoLiveRooms(), ...demoWaitingRooms()]
  return [...rooms, ...demo]
}
