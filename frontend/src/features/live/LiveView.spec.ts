import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useLiveStore } from '@/stores/live'
import { usePredictionStore } from '@/stores/prediction'
import LiveView from './LiveView.vue'

// 라이브를 떠날 때 예측 스토어가 실제로 비워지는지 (S15P11A704-546 리뷰).
//
// `prediction.$reset()`은 전 레포에서 여기 한 곳뿐이라 이게 안 돌면 다음 방에서 `submitted`가 남아
// **제출이 막히고** 이전 방의 확정 카드가 그려진다. 화면은 멀쩡해 보여서 조용히 깨지는 쪽이다.
//
// 잠그는 것은 "언마운트하면 비워진다"가 아니라 **"다음 화면이 먼저 연결을 세워도 비워진다"**이다 —
// 546으로 결과 화면이 마운트에서 `live.connect()`(→`joinRoom()`)를 부르면서 입장 번호(roomSession)가
// 동기로 갱신되고, 리셋이 `disconnect().then`의 세대 가드 안에 있으면 그 경로에서 통째로 사라진다.
//
// 자식 컴포넌트·소켓은 전부 스텁·스파이다. 여기서 보는 것은 언마운트가 남기는 스토어 상태뿐이다.

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<typeof import('vue-router')>('vue-router')
  return {
    ...actual,
    useRoute: () => ({ params: { id: '7' }, query: {}, fullPath: '/rooms/7/live' }),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  }
})

// 방 상세·지갑 조회는 이 스펙과 무관하다 — 네트워크로 새지 않게 막는다(둘 다 스토어가 실패를 삼킨다).
vi.mock('@/shared/api/rooms', async () => {
  const actual = await vi.importActual<typeof import('@/shared/api/rooms')>('@/shared/api/rooms')
  return { ...actual, getAuctionRoom: vi.fn().mockRejectedValue(new Error('상세는 이 스펙 밖')) }
})
vi.mock('@/shared/api/wallets', async () => {
  const actual =
    await vi.importActual<typeof import('@/shared/api/wallets')>('@/shared/api/wallets')
  return { ...actual, getMyWallets: vi.fn().mockRejectedValue(new Error('지갑은 이 스펙 밖')) }
})

const mountView = () =>
  mount(LiveView, {
    global: { stubs: { LiveLayout: true, RevealOverlay: true, ReportModal: true } },
  })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
afterEach(() => vi.restoreAllMocks())

describe('LiveView 퇴장 정리 (S15P11A704-546)', () => {
  it('언마운트하면 예측 스토어를 비운다 — 다음 화면이 먼저 입장 번호를 올려도', async () => {
    const live = useLiveStore()
    const prediction = usePredictionStore()
    vi.spyOn(live, 'connect').mockResolvedValue()
    vi.spyOn(live, 'disconnect').mockResolvedValue()

    const wrapper = mountView()
    await flushPromises()
    // 이 방에서 예측을 제출한 상태 (PRED-01)
    prediction.restoreSubmitted(52_000, 1_000)

    wrapper.unmount()
    // 결과 화면의 `connect()`가 동기로 하는 일 — 입장 번호가 여기서 바뀐다.
    live.joinRoom(7)
    await flushPromises()

    expect(prediction.submitted).toBe(false)
    expect(prediction.myPrediction).toBeNull()
    expect(prediction.myStake).toBe(0)
  })
})
