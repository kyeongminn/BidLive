import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useRoomStore } from './room'
import * as roomsApi from '@/shared/api/rooms'

// 목록이 **전량 로딩에서 커서 페이지로** 바뀌었다 (S15P11A704-396).
// 여기서 조용히 깨지는 것 셋을 잠근다:
//   ① 탭을 빠르게 바꾸면 먼저 보낸 조회가 나중에 도착해 **이전 탭 결과가 그려진다**
//   ② 다음 페이지를 기다리는 사이 탭이 바뀌면 **다른 탭의 방이 이어 붙는다**
//   ③ 목록에 없는 방을 딥링크로 열면 하한가가 폴백으로 떨어져 입찰 검증 기준이 틀어진다
//
// 셋 다 화면은 멀쩡하게 그려진다 — 카드가 몇 장 나오느냐만 달라서 눈으로 못 잡는다.

describe('useRoomStore.loadRooms', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('조건을 서버 쿼리로 넘긴다 — 클라이언트에서 거르지 않는다', async () => {
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms')
    const store = useRoomStore()

    await store.loadRooms({ status: 'ENDED', categoryId: 3 })

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ status: 'ENDED', categoryId: 3 }))
    expect(store.rooms.every((r) => r.status === 'ENDED')).toBe(true)
  })

  it('첫 페이지는 한 번만 조회한다 — 예전처럼 커서를 끝까지 따라가지 않는다', async () => {
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms')
    const store = useRoomStore()

    await store.loadRooms({ status: 'ENDED' })

    expect(spy).toHaveBeenCalledTimes(1)
    // 목 종료 방이 9개라 8건 페이지 기준 첫 장은 8개 + 다음 장이 있다
    expect(store.rooms).toHaveLength(8)
    expect(store.hasNext).toBe(true)
  })

  it('다음 페이지는 앞 페이지를 지우지 않고 이어 붙인다', async () => {
    const store = useRoomStore()
    await store.loadRooms({ status: 'ENDED' })
    const firstIds = store.rooms.map((r) => r.auctionId)

    await store.loadMoreRooms()

    const allIds = store.rooms.map((r) => r.auctionId)
    expect(allIds.slice(0, firstIds.length)).toEqual(firstIds)
    expect(allIds).toHaveLength(9)
    // 같은 방이 두 번 들어가면 안 된다
    expect(new Set(allIds).size).toBe(allIds.length)
    expect(store.hasNext).toBe(false)
  })

  it('마지막 페이지에서 또 불러도 요청이 안 나간다', async () => {
    const store = useRoomStore()
    await store.loadRooms({ status: 'ENDED' })
    await store.loadMoreRooms()
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms')

    await store.loadMoreRooms()

    expect(spy).not.toHaveBeenCalled()
  })

  it('상태별 정렬은 서버 것을 그대로 쓴다 — ENDED는 종료 최신순', async () => {
    // 화면이 다시 세우면 페이지 경계에서 어긋나므로, 순서는 응답 순서가 정본이어야 한다
    const store = useRoomStore()

    await store.loadRooms({ status: 'ENDED' })

    const endedAt = store.rooms.map((r) => Date.parse(r.endedAt ?? ''))
    expect(endedAt).toEqual([...endedAt].sort((a, b) => b - a))
  })

  describe('탭 카운트 — S15P11A704-417', () => {
    it('status는 집계에서 무시된다 — 라이브 탭에서도 대기 숫자를 그려야 한다', async () => {
      const store = useRoomStore()

      await store.loadRooms({ status: 'LIVE' })

      // 목 방: live 4 · waiting 3 (종료는 집계에 없다)
      expect(store.counts).toEqual({ LIVE: 4, WAITING: 3 })
    })

    it('종료 탭으로 조회해도 진행중·대기 숫자가 온다', async () => {
      const store = useRoomStore()

      await store.loadRooms({ status: 'ENDED' })

      expect(store.counts).toEqual({ LIVE: 4, WAITING: 3 })
    })

    it('categoryId는 집계에도 적용된다 — 안 그러면 칩을 켠 숫자가 카드 수와 안 맞는다', async () => {
      const store = useRoomStore()

      // 스포츠·레저(categoryId 6)에는 종료 방만 2개 있다
      await store.loadRooms({ status: 'ENDED', categoryId: 6 })

      expect(store.counts).toEqual({ LIVE: 0, WAITING: 0 })
      expect(store.rooms).toHaveLength(2)
    })

    it('다음 페이지를 받아도 카운트는 그대로다 — 페이지가 아니라 전체 개수다', async () => {
      const store = useRoomStore()
      await store.loadRooms({ status: 'ENDED' })
      const before = { ...store.counts }

      await store.loadMoreRooms()

      expect(store.counts).toEqual(before)
      // 카드는 늘어났는데 숫자는 그대로여야 한다
      expect(store.rooms.length).toBeGreaterThan(8)
    })

    it('카테고리가 바뀌면 카운트를 비운다 — 이전 조건 숫자가 잠깐 보이면 카드와 안 맞는다', async () => {
      const store = useRoomStore()
      await store.loadRooms({ status: 'ENDED' })
      expect(store.counts).not.toBeNull()

      const pending = store.loadRooms({ status: 'ENDED', categoryId: 6 })
      expect(store.counts).toBeNull()

      await pending
    })

    it('상태만 바뀌면 카운트를 비우지 않는다 — 받아올 숫자가 직전과 같다', async () => {
      // 명세: "요청의 `status`는 `counts` 집계에서 무시한다".
      // 비우면 같은 값이 사라졌다 돌아오는 깜빡임만 생긴다 (카드는 실제로 바뀌므로 비운다)
      const store = useRoomStore()
      await store.loadRooms({ status: 'LIVE' })
      const before = { ...store.counts }

      const pending = store.loadRooms({ status: 'ENDED' })
      expect(store.rooms).toHaveLength(0)
      expect(store.counts).toEqual(before)

      await pending
      expect(store.counts).toEqual(before)
    })

    it('서버가 counts를 안 줘도 깨지지 않는다 — 명세는 확정이지만 구현은 아직이다', async () => {
      const real = roomsApi.getAuctionRooms
      vi.spyOn(roomsApi, 'getAuctionRooms').mockImplementation(async (query = {}) => {
        const { counts: _counts, ...rest } = await real(query)
        return rest
      })
      const store = useRoomStore()

      await store.loadRooms({ status: 'LIVE' })

      expect(store.counts).toBeNull()
      expect(store.rooms.length).toBeGreaterThan(0)
    })
  })

  describe('질의 전환', () => {
    it('조건이 바뀌면 응답을 기다리는 동안 이전 목록을 그리지 않는다', async () => {
      // 안 비우면 종료 탭을 눌러도 진행중 카드가 그대로 보인다 —
      // 사용자에겐 "탭이 안 먹었다"가 아니라 **잘못된 탭 내용**이다
      const store = useRoomStore()
      await store.loadRooms({ status: 'LIVE' })
      expect(store.rooms.length).toBeGreaterThan(0)

      const pending = store.loadRooms({ status: 'ENDED' })
      expect(store.rooms).toHaveLength(0)
      expect(store.loading).toBe(true)

      await pending
      expect(store.rooms.every((r) => r.status === 'ENDED')).toBe(true)
    })

    it('같은 조건을 다시 받을 때는 비우지 않는다 — 멀쩡한 화면을 깜빡이게 할 뿐이다', async () => {
      // 홈은 마운트마다 `status=LIVE`를 다시 건다. 매번 비우면 히어로가 깜빡인다
      const store = useRoomStore()
      await store.loadRooms({ status: 'LIVE' })
      const before = store.rooms.length

      const pending = store.loadRooms({ status: 'LIVE' })
      expect(store.rooms).toHaveLength(before)

      await pending
    })

    it('카테고리만 바뀌어도 비운다', async () => {
      const store = useRoomStore()
      await store.loadRooms({ status: 'ENDED' })

      const pending = store.loadRooms({ status: 'ENDED', categoryId: 6 })
      expect(store.rooms).toHaveLength(0)

      await pending
    })
  })

  describe('요청 경합', () => {
    it('늦게 도착한 이전 탭 결과가 지금 탭을 덮지 않는다', async () => {
      // 탭을 빠르게 바꾸면 실제로 생긴다. 덮이면 "종료를 눌렀는데 진행중이 보인다"
      const real = roomsApi.getAuctionRooms
      vi.spyOn(roomsApi, 'getAuctionRooms').mockImplementation(async (query = {}) => {
        const page = await real(query)
        // 먼저 보낸 LIVE 조회만 느리게 만든다
        if (query.status === 'LIVE') await new Promise((r) => setTimeout(r, 40))
        return page
      })
      const store = useRoomStore()

      const slow = store.loadRooms({ status: 'LIVE' })
      const fast = store.loadRooms({ status: 'ENDED' })
      await Promise.all([slow, fast])

      expect(store.rooms.every((r) => r.status === 'ENDED')).toBe(true)
      expect(store.activeQuery.status).toBe('ENDED')
    })

    it('다음 페이지를 기다리는 사이 탭이 바뀌면 이어 붙이지 않는다', async () => {
      const store = useRoomStore()
      await store.loadRooms({ status: 'ENDED' })

      // **더 보기 요청만 느리게** 만든다. 안 그러면 더 보기가 탭 전환보다 먼저 끝나서
      // 경합 자체가 일어나지 않고, 가드를 지워도 통과하는 공허한 테스트가 된다.
      const real = roomsApi.getAuctionRooms
      vi.spyOn(roomsApi, 'getAuctionRooms').mockImplementation(async (query = {}) => {
        const page = await real(query)
        if (query.cursor !== undefined) await new Promise((r) => setTimeout(r, 40))
        return page
      })

      const more = store.loadMoreRooms()
      await store.loadRooms({ status: 'LIVE' })
      await more

      // 종료 방이 진행중 목록에 섞여 있으면 안 된다
      expect(store.rooms.every((r) => r.status === 'LIVE')).toBe(true)
    })
  })

  it('조회가 실패하면 loadError에 담고 loaded를 세우지 않는다', async () => {
    vi.spyOn(roomsApi, 'getAuctionRooms').mockRejectedValue(new Error('boom'))
    const store = useRoomStore()

    await store.loadRooms()

    expect(store.loaded).toBe(false)
    expect(store.loadError).not.toBeNull()
  })

  it('더 보기가 실패해도 이미 보이는 목록은 지우지 않는다', async () => {
    const store = useRoomStore()
    await store.loadRooms({ status: 'ENDED' })
    const before = store.rooms.length
    vi.spyOn(roomsApi, 'getAuctionRooms').mockRejectedValue(new Error('boom'))

    await store.loadMoreRooms()

    expect(store.rooms).toHaveLength(before)
    expect(store.loadError).not.toBeNull()
  })
})

describe('useRoomStore.loadRoomDetail', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('목록에 없는 방도 딥링크로 찾을 수 있다', async () => {
    // 목록이 "현재 페이지"가 되면서 `rooms.find`가 못 찾는 경우가 기본 동선이 됐다.
    // 못 찾으면 LiveView가 하한가 30,000P 폴백으로 떨어져 입찰 검증 기준이 틀어진다.
    const store = useRoomStore()
    await store.loadRooms({ status: 'LIVE' })
    expect(store.rooms.some((r) => r.auctionId === 9)).toBe(false)

    await store.loadRoomDetail(9)

    expect(store.detailOf(9)?.reservePrice).toBeGreaterThan(0)
  })

  it('같은 방을 두 번 물어도 조회는 한 번만 나간다', async () => {
    const store = useRoomStore()
    await store.loadRoomDetail(1)
    const spy = vi.spyOn(roomsApi, 'getAuctionRoom')

    await store.loadRoomDetail(1)

    expect(spy).not.toHaveBeenCalled()
  })
})
