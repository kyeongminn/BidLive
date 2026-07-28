// ROOM-08·PRED-05 홈(main) 목 데이터 (S15P11A704-309).
//
// **백엔드 연동 전 임시 파일이다.** 값은 디자인 단일 소스(`비드라이브 인터랙티브.html`)의
// `LEADERS`·`HEROES` 배열에서 그대로 옮겼다.
//
// 히어로는 정본이 방을 **배열 인덱스**(`ROOMS[h.ix]`)로 참조하는데, 여기서는 **방 id**로 엮는다 —
// 목 배열 순서가 바뀌어도 안 깨진다.

import { endAtMs, roomStateOf, type AuctionRoomSummary } from '@/stores/room'

/**
 * 오늘 낙찰가 예측 수익률 순위 (PRED-05).
 *
 * ⚠️ **정산된 베팅만** 집계한다. 진행 중 베팅을 넣으면 예측이 새어나가 herding 방지 원칙이 깨진다
 * (AGENTS.md 규칙 7 — 라이브 중 분포 노출 금지). 정본도 같은 주석을 달고 있다.
 */
export interface LeaderEntry {
  name: string
  /** 수익률 % */
  rate: number
  /** 정산된 베팅 수 */
  bets: number
  hits: number
}

export const mockLeaders: LeaderEntry[] = [
  { name: '가온', rate: 312, bets: 9, hits: 6 },
  { name: '제이든', rate: 268, bets: 14, hits: 8 },
  { name: '루미', rate: 240, bets: 7, hits: 5 },
  { name: '현우', rate: 205, bets: 11, hits: 7 },
  { name: '소라', rate: 188, bets: 6, hits: 4 },
  { name: '테오', rate: 171, bets: 19, hits: 10 },
  { name: '민지', rate: 150, bets: 8, hits: 5 },
  { name: '재하', rate: 133, bets: 12, hits: 6 },
  { name: '유나', rate: 119, bets: 5, hits: 3 },
  { name: '도윤', rate: 104, bets: 15, hits: 7 },
]

/** 1~3위는 메달, 그 아래는 `N위` (정본 `medal()`) */
export function rankLabel(index: number): string {
  return ['🥇', '🥈', '🥉'][index] ?? `${index + 1}위`
}

/** 히어로 배너 한 장 — 방 데이터 + 정본의 편집 카피 */
export interface HeroSlide {
  room: AuctionRoomSummary
  /** 큐레이션 태그 (정본 `HEROES[].tag`) */
  tag: string
  /** 서버가 마스킹하기 전의 표시용 판매자명 */
  sellerName: string
}

/**
 * 정본 `HEROES` 4장. 정본은 인덱스 0·2·3·7을 골랐고 그중 셋(키보드·아트토이·스니커즈)이
 * 우리 목의 라이브 방과 제목까지 같다.
 *
 * ⚠️ 정본의 네 번째(`빈티지 필름 카메라 세트`)는 우리 목에 없다 — 목이 정본 18개 방 중
 * 4개만 들고 있기 때문이다. 그 자리에 남은 라이브 방(`한정판 피규어 미개봉`)을 넣고
 * 태그만 정본 어투로 새로 달았다. **대응 방이 없어서지 정본을 임의로 바꾼 것이 아니다.**
 */
const HERO_SOURCE: Array<{ roomId: number; tag: string; sellerName: string }> = [
  { roomId: 1, tag: '🔥 지금 가장 뜨거운 라이브', sellerName: '지훈' },
  { roomId: 2, tag: '🎁 미개봉 그대로', sellerName: '서연' },
  { roomId: 3, tag: '🎨 컬렉터 주목', sellerName: '민재' },
  { roomId: 4, tag: '👟 입찰 경쟁 과열', sellerName: '다은' },
]

/**
 * 방 목록을 **인자로 받는다** — 화면이 `room` 스토어를 단일 소스로 쓰게 하려는 것이다.
 * 여기서 `mockRooms`를 직접 읽으면 화면이 스토어와 목 두 곳에서 데이터를 가져오게 된다.
 */
export function mockHeroSlides(rooms: readonly AuctionRoomSummary[]): HeroSlide[] {
  return HERO_SOURCE.flatMap(({ roomId, tag, sellerName }) => {
    const room = rooms.find((entry) => entry.auctionId === roomId)
    // 방이 아직 안 실렸거나 빠져도 배너가 통째로 죽지 않게 조용히 건너뛴다
    return room === undefined ? [] : [{ room, tag, sellerName }]
  })
}

/**
 * 마감 임박 — 진행 중 방 앞에서 몇 개.
 *
 * **정렬하지 않는다.** 「경매방 목록 조회」(ROOM-02, 확정)가 "`LIVE`는 `endAt` 오름차순"으로
 * 정렬 정책을 서버 몫으로 못 박았고, `MainView`가 `status=LIVE`로 받으므로 이미 그 순서다
 * (목도 같은 정책을 재현한다 — `shared/api/rooms.ts`의 `mockSortByStatusPolicy`).
 * 여기서 다시 세우면 커서 페이지 경계에서 서버 순서와 어긋난다 (S15P11A704-396).
 */
export function mockEndingSoon(
  rooms: readonly AuctionRoomSummary[],
  limit = 4,
): AuctionRoomSummary[] {
  // 마감 시각이 없는 방은 카운트다운을 못 그리므로 제외한다 (상태 필터는 서버가 이미 걸었다)
  return rooms
    .filter((room) => roomStateOf(room) === 'live' && endAtMs(room) !== undefined)
    .slice(0, limit)
}
