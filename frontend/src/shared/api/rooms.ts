// ROOM 경매방 API (S15P11A704-59)
//
// 명세 근거 (경로가 `auction-rooms`인 것과 `auctions`인 것이 갈린다 — 명세 그대로 따른다)
// - 목록 조회:   GET    /api/v1/auction-rooms
// - 곧 시작:     GET    /api/v1/auction-rooms/upcoming
// - 상세 조회:   GET    /api/v1/auction-rooms/{auctionId}
// - 생성:        POST   /api/v1/auction-rooms
// - 수정:        PATCH  /api/v1/auction-rooms/{auctionId}
// - 삭제:        DELETE /api/v1/auction-rooms/{auctionId}      (204)
// - 방송 시작:   POST   /api/v1/auction-rooms/{auctionId}/start
// - 입장:        POST   /api/v1/auction-rooms/{auctionId}/join
//
// 반면 입찰·연장·예측·스냅샷은 `/api/v1/auctions/{auctionId}/...`다 (`bids.ts`·`predictions.ts`).

import { http } from '@/shared/api/http'
import { isMockApi, mockCursorPage, mockDelay } from '@/shared/api/mock'
import { mockRooms } from '@/mocks/rooms'
import type { CursorPage, CursorPageQuery, Id, IsoDateTime } from '@/shared/api/types'
import { toIsoDateTime } from '@/shared/api/types'

export const AUCTION_ROOMS_PATH = '/auction-rooms'

/**
 * 경매방 상태. **명세 「경매방 목록 조회」의 `status` 필터가 정의한 3값이 단일 소스**다.
 * (`docs/04` §6.1이 "값 목록 미확인 · 최우선 확인 대상"으로 남겨 둔 항목의 답이다.)
 *
 * ⚠️ 단 「경매 상태 스냅샷」(WS-03) 예시만 `"auctionStatus": "OPEN"`을 쓴다 —
 *    명세 내부 불일치이므로 `bids.ts`의 스냅샷 타입은 좁히지 않고 string으로 둔다.
 */
export type AuctionStatus = 'WAITING' | 'LIVE' | 'ENDED'

/** `auction_room.start_type` — 예약 시각은 **안내용**이고 실제 시작은 판매자 수동이다 */
export type StartType = 'IMMEDIATE' | 'SCHEDULED'

/** 화면(`mocks/rooms.ts`의 `RoomState`)에서 쓰는 소문자 상태로의 매핑 */
export const ROOM_STATE_BY_AUCTION_STATUS: Record<AuctionStatus, 'waiting' | 'live' | 'ended'> = {
  WAITING: 'waiting',
  LIVE: 'live',
  ENDED: 'ended',
}

// ── 목록 (ROOM-02) ──

export interface AuctionRoomListQuery extends CursorPageQuery {
  status?: AuctionStatus
  /**
   * ⚠️ 명세 불일치: 목록 필터는 `categoryId`(Long)인데 생성·수정 요청은 `category`(코드 문자열)다.
   * 게다가 카테고리 목록 조회 API가 명세서에 없어서 id ↔ code 대응을 받을 방법이 없다.
   */
  categoryId?: number
  /** 경매방 제목 또는 상품명 검색어 */
  keyword?: string
}

/** 목록 카드 1건. 비크리 원칙상 금액은 하한가만, 나머지는 집계값뿐이다 */
export interface AuctionRoomSummary {
  auctionId: Id
  title: string
  thumbnailUrl: string | null
  /** 서버가 마스킹한 판매자 닉네임 (예: "서연***") */
  sellerNickname: string
  reservePrice: number
  bidCount: number
  /** 예측 베팅 참여 인원 (입찰 참여자 수와 다르다) */
  predictionParticipantCount: number
  scheduledAt: IsoDateTime | null
  /** 서버 권위 마감 시각. 시작 전에는 null이다 (BID-05 — 남은 시간은 이 값 기준으로 표시만 한다) */
  endAt: IsoDateTime | null
  status: AuctionStatus
  viewerCount: number
}

// ── 상세 (ROOM-03) ──

export interface AuctionRoomProduct {
  productId: Id
  title: string
  description: string
  /** ⚠️ 단일 이미지다. DB의 `product_image`(다중·정렬·대표 지정)와 어긋난다 */
  imageUrl: string
}

export interface AuctionRoomSeller {
  /** 마스킹된 닉네임 */
  nickname: string
  /** ⚠️ DB 스키마에 판매자 평점 컬럼이 없다 — 출처 확인 필요 */
  rating: number
}

export interface AuctionRoomDetail {
  auctionId: Id
  title: string
  status: AuctionStatus
  reservePrice: number
  scheduledAt: IsoDateTime | null
  durationMinutes: number
  viewerCount: number
  product: AuctionRoomProduct
  seller: AuctionRoomSeller
  /** 서버가 상태·접근 정책으로 계산한 입장 가능 여부 */
  canEnter: boolean
}

// ── 생성·수정 (ROOM-01·ROOM-04) ──

export interface AuctionProductInput {
  title: string
  description: string
  /** 카테고리 **코드** 문자열 (예: `ELECTRONICS`) */
  category: string
  /** 미리 업로드한 단일 이미지 URL. ⚠️ 업로드 엔드포인트가 명세서에 없다 */
  imageUrl: string
}

export interface AuctionConditionInput {
  reservePrice: number
  durationMinutes: number
  startType: StartType
  /** `SCHEDULED`일 때만 필수. `IMMEDIATE`면 생략한다 */
  scheduledAt?: IsoDateTime
}

export interface CreateAuctionRoomRequest {
  product: AuctionProductInput
  auction: AuctionConditionInput
}

export interface CreateAuctionRoomResponse {
  auctionId: Id
  productId: Id
  sellerId: Id
  /** 시작 방식과 무관하게 생성 직후는 항상 `WAITING`이다 */
  status: AuctionStatus
  reservePrice: number
  durationMinutes: number
  startType: StartType
  scheduledAt: IsoDateTime | null
  createdAt: IsoDateTime
}

export interface UpdateAuctionRoomRequest {
  product?: Partial<AuctionProductInput>
  auction?: Partial<AuctionConditionInput>
}

export interface UpdateAuctionRoomResponse {
  auctionId: Id
  productId: Id
  status: AuctionStatus
  product: AuctionProductInput
  auction: AuctionConditionInput
  updatedAt: IsoDateTime
}

// ── 방송 시작 (ROOM-05 / LIVE-02) ──

export interface StartAuctionRoomResponse {
  auctionId: Id
  status: AuctionStatus
  startedAt: IsoDateTime
  /** `startedAt + durationMinutes`를 **서버가** 계산한 값 */
  endAt: IsoDateTime
  durationMinutes: number
  /** 응답 시점의 서버 시각 — `serverOffset` 초기값으로 쓸 수 있다 (BID-05) */
  serverTime: IsoDateTime
}

// ── 입장 (ROOM-07) ──

export interface AuctionRoomPermissions {
  chat: boolean
  bid: boolean
  prediction: boolean
}

export interface AuctionRoomDestinations {
  room: string
  chat: string
}

export interface JoinAuctionRoomResponse {
  auctionId: Id
  roomStatus: AuctionStatus
  /** 대기방 응답에만 있는 안내용 시각 */
  scheduledAt?: IsoDateTime
  permissions: AuctionRoomPermissions
  /** 대기방 응답에만 있는 구독 destination */
  destinations?: AuctionRoomDestinations
  /** 진행 중 입장 응답에만 있는 AI-03 요약 제공 여부 */
  catchUpSummaryAvailable?: boolean
}

// ── 곧 시작 (ROOM-08) ──

export interface UpcomingAuctionRoom {
  auctionId: Id
  productTitle: string
  imageUrl: string | null
  scheduledAt: IsoDateTime
  waitingCount: number
  status: AuctionStatus
}

export interface UpcomingAuctionRoomsResponse {
  items: UpcomingAuctionRoom[]
  totalCount: number
  /** 최대 5개만 반환하고 초과분은 이 값으로 알려준다 */
  hiddenCount: number
}

// ── 엔드포인트 ──

/** ROOM-02 경매방 목록. 기본 8건, LIVE는 마감 임박순 / WAITING은 예정 시각순 / ENDED는 종료 최신순 */
export async function getAuctionRooms(
  query: AuctionRoomListQuery = {},
): Promise<CursorPage<AuctionRoomSummary>> {
  if (isMockApi()) {
    await mockDelay()
    const filtered = mockAuctionRoomSummaries().filter(
      (room) =>
        (query.status === undefined || room.status === query.status) &&
        (query.keyword === undefined || room.title.includes(query.keyword)),
    )
    return mockCursorPage(filtered, query, 8)
  }
  const { data } = await http.get<CursorPage<AuctionRoomSummary>>(AUCTION_ROOMS_PATH, {
    params: query,
  })
  return data
}

/** ROOM-08 지금부터 1시간 이내 시작 예정인 대기방 (최대 5개) */
export async function getUpcomingAuctionRooms(limit = 5): Promise<UpcomingAuctionRoomsResponse> {
  if (isMockApi()) {
    await mockDelay()
    const waiting = mockAuctionRoomSummaries().filter((room) => room.status === 'WAITING')
    const items = waiting.slice(0, limit).map<UpcomingAuctionRoom>((room) => ({
      auctionId: room.auctionId,
      productTitle: room.title,
      imageUrl: room.thumbnailUrl,
      scheduledAt: room.scheduledAt ?? new Date().toISOString(),
      waitingCount: room.predictionParticipantCount,
      status: 'WAITING',
    }))
    return {
      items,
      totalCount: waiting.length,
      hiddenCount: Math.max(0, waiting.length - items.length),
    }
  }
  const { data } = await http.get<UpcomingAuctionRoomsResponse>(`${AUCTION_ROOMS_PATH}/upcoming`, {
    params: { limit },
  })
  return data
}

/** ROOM-03 경매방 상세 */
export async function getAuctionRoom(auctionId: Id): Promise<AuctionRoomDetail> {
  if (isMockApi()) {
    await mockDelay()
    const summary =
      mockAuctionRoomSummaries().find((room) => room.auctionId === auctionId) ??
      mockAuctionRoomSummaries()[0]
    return {
      auctionId,
      title: summary?.title ?? '목 경매방',
      status: summary?.status ?? 'WAITING',
      reservePrice: summary?.reservePrice ?? 10_000,
      scheduledAt: summary?.scheduledAt ?? null,
      durationMinutes: 15,
      viewerCount: summary?.viewerCount ?? 0,
      product: {
        productId: auctionId,
        title: summary?.title ?? '목 상품',
        description: '목 데이터 상품 설명입니다.',
        imageUrl: summary?.thumbnailUrl ?? '',
      },
      seller: { nickname: '판**', rating: 4.8 },
      canEnter: true,
    }
  }
  const { data } = await http.get<AuctionRoomDetail>(`${AUCTION_ROOMS_PATH}/${auctionId}`)
  return data
}

/** ROOM-01 상품 + 경매방 동시 생성 (서버 한 트랜잭션). 생성 직후 상태는 항상 `WAITING` */
export async function createAuctionRoom(
  request: CreateAuctionRoomRequest,
): Promise<CreateAuctionRoomResponse> {
  if (isMockApi()) {
    await mockDelay(400)
    const now = new Date().toISOString()
    return {
      auctionId: Date.now() % 100_000,
      productId: (Date.now() % 100_000) + 1,
      sellerId: 25,
      status: 'WAITING',
      reservePrice: request.auction.reservePrice,
      durationMinutes: request.auction.durationMinutes,
      startType: request.auction.startType,
      scheduledAt: request.auction.scheduledAt ?? null,
      createdAt: now,
    }
  }
  const { data } = await http.post<CreateAuctionRoomResponse>(AUCTION_ROOMS_PATH, request)
  return data
}

/** ROOM-04 수정 — `WAITING` 상태에서만 가능하다 */
export async function updateAuctionRoom(
  auctionId: Id,
  request: UpdateAuctionRoomRequest,
): Promise<UpdateAuctionRoomResponse> {
  if (isMockApi()) {
    await mockDelay(400)
    const current = await getAuctionRoom(auctionId)
    return {
      auctionId,
      productId: current.product.productId,
      status: current.status,
      product: {
        title: request.product?.title ?? current.product.title,
        description: request.product?.description ?? current.product.description,
        // 상세 조회가 category를 주지 않는다 — 요청에 없으면 빈 문자열로 둔다 (목 한정)
        category: request.product?.category ?? '',
        imageUrl: request.product?.imageUrl ?? current.product.imageUrl,
      },
      auction: {
        reservePrice: request.auction?.reservePrice ?? current.reservePrice,
        durationMinutes: request.auction?.durationMinutes ?? current.durationMinutes,
        startType:
          request.auction?.startType ?? (current.scheduledAt === null ? 'IMMEDIATE' : 'SCHEDULED'),
        scheduledAt: request.auction?.scheduledAt ?? current.scheduledAt ?? undefined,
      },
      updatedAt: new Date().toISOString(),
    }
  }
  const { data } = await http.patch<UpdateAuctionRoomResponse>(
    `${AUCTION_ROOMS_PATH}/${auctionId}`,
    request,
  )
  return data
}

/** ROOM-04 삭제 — 시작 후·참여 이력이 있으면 409 */
export async function deleteAuctionRoom(auctionId: Id): Promise<void> {
  if (isMockApi()) {
    await mockDelay(200)
    return
  }
  await http.delete<void>(`${AUCTION_ROOMS_PATH}/${auctionId}`)
}

/**
 * ROOM-05 방송 시작 (판매자 수동).
 * 예약 시각(`scheduledAt`)은 안내용이라 그 시각이 되어도 자동으로 시작하지 않는다.
 */
export async function startAuctionRoom(auctionId: Id): Promise<StartAuctionRoomResponse> {
  if (isMockApi()) {
    await mockDelay(300)
    const now = Date.now()
    const durationMinutes = 15
    return {
      auctionId,
      status: 'LIVE',
      startedAt: toIsoDateTime(now),
      endAt: toIsoDateTime(now + durationMinutes * 60_000),
      durationMinutes,
      serverTime: toIsoDateTime(now),
    }
  }
  const { data } = await http.post<StartAuctionRoomResponse>(
    `${AUCTION_ROOMS_PATH}/${auctionId}/start`,
  )
  return data
}

/** ROOM-07 입장 — 권한과 구독 destination을 받는다 (대기방/라이브 응답 모양이 다르다) */
export async function joinAuctionRoom(auctionId: Id): Promise<JoinAuctionRoomResponse> {
  if (isMockApi()) {
    await mockDelay(200)
    return {
      auctionId,
      roomStatus: 'WAITING',
      scheduledAt: new Date(Date.now() + 600_000).toISOString(),
      permissions: { chat: true, bid: false, prediction: false },
      destinations: {
        room: `/topic/auctions/${auctionId}`,
        chat: `/topic/auctions/${auctionId}/chat`,
      },
    }
  }
  const { data } = await http.post<JoinAuctionRoomResponse>(
    `${AUCTION_ROOMS_PATH}/${auctionId}/join`,
  )
  return data
}

// ── 목 어댑터 ──
//
// 기존 화면 목 데이터(`src/mocks/rooms.ts`)를 명세 응답 모양으로 변환한다.
// 실 연동 시 이 함수와 위쪽 `isMockApi()` 분기만 지우면 된다.

const AUCTION_STATUS_BY_ROOM_STATE = {
  live: 'LIVE',
  waiting: 'WAITING',
  ended: 'ENDED',
} as const

function mockAuctionRoomSummaries(): AuctionRoomSummary[] {
  return mockRooms.map((room) => ({
    auctionId: room.id,
    title: room.title,
    thumbnailUrl: null,
    sellerNickname: '판**',
    reservePrice: room.startPrice,
    bidCount: room.bidCount,
    predictionParticipantCount: room.participantCount,
    scheduledAt: room.startsAt === undefined ? null : toIsoDateTime(room.startsAt),
    endAt: room.endsAt === undefined ? null : toIsoDateTime(room.endsAt),
    status: AUCTION_STATUS_BY_ROOM_STATE[room.state],
    viewerCount: room.viewerCount,
  }))
}
