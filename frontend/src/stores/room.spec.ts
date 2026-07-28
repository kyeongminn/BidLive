import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useRoomStore } from './room'
import * as roomsApi from '@/shared/api/rooms'

// `loadRooms()` 한 번이 **요청 여러 개**다(목록이 커서 페이지라 페이지당 1회).
// 그래서 겹치면 배로 늘어난다 — 홈에서 목록으로 넘어가면 두 벌이 동시에 도는 상황이 실제로 생긴다.
// 요청 수는 화면에 안 보여서 눈으로 못 잡는다 (MR !96 리뷰).

describe('useRoomStore.loadRooms', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('겹쳐 불러도 조회는 한 번만 나간다 — 같은 프라미스를 공유한다', async () => {
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms')
    const store = useRoomStore()

    // 홈이 부르는 중에 목록 화면이 진입한 상황
    await Promise.all([store.loadRooms(), store.loadRooms(), store.loadRooms()])

    // 목 방이 9개라 8건 페이지 기준 2번이면 끝난다. 세 벌이 겹쳤어도 그 이상 나가면 안 된다.
    const pagesForOneLoad = spy.mock.calls.length
    expect(pagesForOneLoad).toBeLessThanOrEqual(2)
    expect(store.loaded).toBe(true)
  })

  it('끝난 뒤에는 다시 조회한다 — 목록은 계속 바뀌므로 한 번 받고 얼리지 않는다', async () => {
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms')
    const store = useRoomStore()

    await store.loadRooms()
    const afterFirst = spy.mock.calls.length
    await store.loadRooms()

    expect(spy.mock.calls.length).toBeGreaterThan(afterFirst)
  })

  it('커서를 따라가 8건 페이지 너머의 방까지 받는다', async () => {
    // 한 번만 부르면 9번째 방(종료)이 잘려 종료 탭 카운트가 2→1로 줄었다
    const store = useRoomStore()

    await store.loadRooms()

    const ended = store.rooms.filter((r) => r.status === 'ENDED')
    expect(ended).toHaveLength(2)
    expect(store.rooms.length).toBeGreaterThan(8)
  })

  it('조회가 실패하면 loadError에 담고 loaded를 세우지 않는다', async () => {
    vi.spyOn(roomsApi, 'getAuctionRooms').mockRejectedValue(new Error('boom'))
    const store = useRoomStore()

    await store.loadRooms()

    expect(store.loaded).toBe(false)
    expect(store.loadError).not.toBeNull()
  })

  it('실패한 뒤에도 다시 시도할 수 있다 — in-flight 슬롯이 비워진다', async () => {
    const spy = vi.spyOn(roomsApi, 'getAuctionRooms').mockRejectedValue(new Error('boom'))
    const store = useRoomStore()

    await store.loadRooms()
    spy.mockRestore()
    await store.loadRooms()

    expect(store.loaded).toBe(true)
    expect(store.loadError).toBeNull()
  })
})
