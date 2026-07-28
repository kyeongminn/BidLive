import { defineStore } from 'pinia'
import type { RoomState } from '@/mocks/rooms'
import {
  AUCTION_STATUS_BY_ROOM_STATE,
  ROOM_STATE_BY_AUCTION_STATUS,
  getAuctionRooms,
  type AuctionRoomSummary,
} from '@/shared/api/rooms'
import { toApiError } from '@/shared/api/errors'
import { toIsoDateTime } from '@/shared/api/types'

export type { RoomState }
export type { AuctionRoomSummary }

/**
 * 화면이 쓰는 방 상태는 소문자다(`?state=live` 딥링크가 정본이라 바꿀 수 없다).
 * 서버는 대문자 `AuctionStatus`를 주므로 경계에서만 옮긴다.
 */
export const roomStateOf = (room: AuctionRoomSummary): RoomState =>
  ROOM_STATE_BY_AUCTION_STATUS[room.status]

/** 카운트다운·정렬용 epoch ms. 서버는 ISO를 주고 시각 계산은 절대 시각으로만 한다 (BID-05) */
export function endAtMs(room: AuctionRoomSummary): number | undefined {
  if (room.endAt === null) return undefined
  const ms = Date.parse(room.endAt)
  return Number.isNaN(ms) ? undefined : ms
}

/** product.condition_status — nullable + CHECK IN ('NEW','LIKE_NEW','USED','DAMAGED') */
export type ConditionStatus = 'NEW' | 'LIKE_NEW' | 'USED' | 'DAMAGED'

/** auction_room.start_type — CHECK IN ('IMMEDIATE','SCHEDULED') */
export type StartType = 'IMMEDIATE' | 'SCHEDULED'

/**
 * product_image 한 장.
 * - `sortOrder`는 1부터 연속 (`sort_order > 0` + `UNIQUE(product_id, sort_order)`)
 * - `isThumbnail`은 전체에서 최대 1장만 true (`uq_product_single_thumbnail`, 0장도 허용)
 */
export interface ProductImageDraft {
  /** 로컬 미리보기 식별자 (서버 전송 대상 아님) */
  id: string
  imageUrl: string
  sortOrder: number
  isThumbnail: boolean
}

/**
 * ROOM-01 방 개설 요청 페이로드.
 * `product` + `product_image[]` + `auction_room` 3개 테이블을 한 번에 만드는 형태로 가정한다
 * (단일 요청인지 단계별인지는 백엔드 확인 필요 — docs/04 §6.4).
 * `moderation_status`는 서버가 정하므로 페이로드에 없다 (등록 직후 PENDING).
 */
export interface CreateRoomPayload {
  product: {
    /** product.title VARCHAR(100) NOT NULL */
    title: string
    /** product.description TEXT NOT NULL — 빈 문자열 불가 */
    description: string
    /** product_category.code */
    categoryCode: string
    /** nullable — "선택 안 함"이 유효하다 */
    conditionStatus: ConditionStatus | null
    images: ProductImageDraft[]
  }
  room: {
    /** auction_room.reserve_price > 0 */
    reservePrice: number
    /** auction_room.duration_minutes > 0 */
    durationMinutes: number
    startType: StartType
    /** ck_auction_room_schedule: IMMEDIATE면 반드시 null, SCHEDULED면 반드시 값 (ISO 문자열) */
    scheduledAt: string | null
  }
}

export interface CreateRoomResult {
  roomId: number
  startType: StartType
}

/** 목록 전체를 받을 때 따라갈 최대 페이지 수 (8건 × 12 = 96방). 런어웨이 방지용 상한이다 */
const MAX_ROOM_PAGES = 12

/**
 * 진행 중인 목록 조회. **한 번의 `loadRooms()`가 요청 여러 개**(페이지당 1회)라 겹치면 배로 늘어난다 —
 * 홈(`MainView`)에서 목록(`RoomListView`)으로 넘어가면 두 벌이 동시에 도는 상황이 실제로 생긴다.
 *
 * `stores/auth.ts`의 `inFlightTerms`와 같은 방식이다. 조기 return이 아니라 **같은 프라미스를 돌려준다** —
 * `createRoom`이 `await this.loadRooms()`로 목록을 기다리기 때문에 나중에 온 호출도 기다릴 수 있어야 한다.
 */
let inFlightRooms: Promise<void> | null = null

// 오너: FE1 (ROOM-01~07)
export const useRoomStore = defineStore('room', {
  state: () => ({
    rooms: [] as AuctionRoomSummary[],
    loaded: false,
    loadError: null as string | null,
    creating: false,
  }),
  actions: {
    /**
     * ROOM-02 방 목록 조회 (`GET /auction-rooms`).
     *
     * 필터 없이 **전부** 받아 화면에서 상태·카테고리로 거른다. 탭 라벨이 `진행중 4 · 대기 3 · 종료 2`처럼
     * 상태별 개수를 보여주는데(와이어프레임 `livelist`), 서버가 총계를 주지 않아 세려면 다 갖고 있어야 한다.
     *
     * 그래서 커서를 끝까지 따라간다 — 응답이 **기본 8건 페이지**라 한 번만 부르면 9번째 방부터 잘린다.
     * (실제로 종료 탭 카운트가 2→1로 줄어드는 걸로 드러났다.)
     *
     * ⚠️ 방이 늘면 이 방식은 무너진다. 무한 스크롤 + 서버 총계로 가는 게 맞고,
     *    그건 목록 화면 전체 재설계라 별건이다 → S15P11A704-396.
     */
    loadRooms(): Promise<void> {
      if (inFlightRooms) return inFlightRooms
      this.loadError = null
      inFlightRooms = (async () => {
        try {
          const all: AuctionRoomSummary[] = []
          let cursor: string | undefined
          // 서버가 hasNext를 잘못 주는 경우에도 무한 루프에 빠지지 않게 상한을 둔다
          for (let page = 0; page < MAX_ROOM_PAGES; page += 1) {
            const result = await getAuctionRooms(cursor === undefined ? {} : { cursor })
            all.push(...result.items)
            if (!result.hasNext || result.nextCursor === null) break
            cursor = result.nextCursor
          }
          this.rooms = all
          this.loaded = true
        } catch (error) {
          this.loadError = toApiError(error).message
        } finally {
          inFlightRooms = null
        }
      })()
      return inFlightRooms
    },

    // ROOM-01 방 개설 (상품 등록 + 경매 조건)
    async createRoom(payload: CreateRoomPayload): Promise<CreateRoomResult> {
      // TODO: shared/api/http.ts 경유 실API로 교체 (POST /rooms) — 컴포넌트에서 직접 호출 금지
      this.creating = true
      try {
        await new Promise((resolve) => setTimeout(resolve, 400))

        if (!this.loaded) await this.loadRooms()

        const roomId = this.rooms.reduce((max, r) => Math.max(max, Number(r.auctionId)), 0) + 1
        const immediate = payload.room.startType === 'IMMEDIATE'

        // 목 응답: 서버가 만들어 줄 방을 목록 앞에 끼워 넣어 개설 직후 화면에서 보이게 한다.
        // 진행 시간은 서버가 endAt(절대 시각)으로 확정하며, 여기서는 목 값일 뿐이다 (BID-05).
        const created: AuctionRoomSummary = {
          auctionId: roomId,
          title: payload.product.title,
          thumbnailUrl: null,
          categoryCode: payload.product.categoryCode,
          sellerNickname: '나',
          reservePrice: payload.room.reservePrice,
          bidCount: 0,
          predictionParticipantCount: 0,
          scheduledAt: payload.room.scheduledAt,
          endAt: immediate
            ? toIsoDateTime(Date.now() + payload.room.durationMinutes * 60_000)
            : null,
          // 개설 직후에는 종료 결과가 없다
          soldPrice: null,
          endedAt: null,
          status: AUCTION_STATUS_BY_ROOM_STATE[immediate ? 'live' : 'waiting'],
          viewerCount: 0,
        }
        this.rooms = [created, ...this.rooms]

        return { roomId, startType: payload.room.startType }
      } finally {
        this.creating = false
      }
    },
  },
})
