import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useLiveStore } from '@/stores/live'
import WaitingRoomView from './WaitingRoomView.vue'

// 목 대기방 서버 시계 시드가 **실제로 돌아가는지** (S15P11A704-448).
//
// seedMockServerClock 자체는 mocks/waitingRoom.spec.ts가 단위로 검증한다. 하지만 그것만으로는
// 호출부가 사라져도 통과한다 — 이 티켓의 요점은 "대기방 진입 시 오프셋이 세워진다"이므로 진입 경로를 잠근다.
//
// 자식 컴포넌트는 스텁한다. 여기서 보는 것은 enter()가 남기는 스토어 상태뿐이고, 스테이지·채팅 렌더는
// 각자의 스펙이 본다.

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<typeof import('vue-router')>('vue-router')
  return {
    ...actual,
    useRoute: () => ({ params: { id: '7' }, fullPath: '/rooms/7/waiting' }),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  }
})

const { joinMock, detailMock } = vi.hoisted(() => ({
  joinMock: vi.fn(),
  detailMock: vi.fn(),
}))
vi.mock('@/shared/api/rooms', async () => {
  const actual = await vi.importActual<typeof import('@/shared/api/rooms')>('@/shared/api/rooms')
  return { ...actual, joinAuctionRoom: joinMock, getAuctionRoom: detailMock }
})

const mountView = () =>
  mount(WaitingRoomView, {
    global: {
      stubs: { WaitingStage: true, WaitingLockedDock: true, ChatPanel: true, RouterLink: true },
    },
  })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  joinMock.mockResolvedValue({
    auctionId: 7,
    roomStatus: 'WAITING',
    permissions: { chat: true, bid: false, prediction: false },
    destinations: { room: '/topic/auctions/7', chat: '/topic/auctions/7/chat' },
  })
  detailMock.mockResolvedValue({
    viewerCount: 3,
    scheduledAt: null,
    title: '키보드',
    imageUrl: null,
  })
})
afterEach(() => vi.restoreAllMocks())

describe('WaitingRoomView 목 서버 시계 (S15P11A704-448)', () => {
  it('대기방 진입 시 serverOffset을 세운다 — 없으면 카운트다운이 계산되지 않는다', async () => {
    const live = useLiveStore()
    expect(live.serverOffset).toBeNull()

    const wrapper = mountView()
    await flushPromises()

    // 목 모드엔 TIME_SYNC가 없다. 시드가 없으면 이 값이 null로 남아 '시작까지'가 빈 값이 된다.
    expect(live.serverOffset).toBe(0)
    wrapper.unmount()
  })

  it('진입 전에는 세워지지 않는다 — 시드가 enter() 경로에 있다는 확인', () => {
    const live = useLiveStore()
    expect(live.serverOffset).toBeNull()
  })
})
