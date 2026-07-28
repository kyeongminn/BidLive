import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import LiveStage from './LiveStage.vue'

// 저대역폭 오디오-온리 토글(S15P11A704-378, LIVE-04)의 배선 검증.
// 실 미디어 서버가 없어 실제 대역폭·<video> 블랙아웃은 확인 못 하지만, OpenVidu SDK·토큰 발급·목 스위치를 모킹해
// "토글이 subscribeToVideo를 부르는가 / 재구독에도 상태를 유지하는가 / 목 모드에선 시각 전환하는가"를 결정론적으로 고정한다.

const h = vi.hoisted(() => {
  const handlers = new Map<string, (p: unknown) => void>()
  const subscribeToVideo = vi.fn()
  const subscriber = { addVideoElement: vi.fn(), subscribeToVideo }
  const session = {
    on: (ev: string, cb: (p: unknown) => void) => {
      handlers.set(ev, cb)
    },
    subscribe: () => subscriber,
    connect: () => Promise.resolve(),
    disconnect: () => {},
  }
  return {
    isMock: { value: true },
    subscribeToVideo,
    session,
    emit: (ev: string, p?: unknown) => handlers.get(ev)?.(p),
    reset: () => handlers.clear(),
  }
})

vi.mock('@/shared/api/mock', () => ({ isMockApi: () => h.isMock.value }))
vi.mock('./api', () => ({ issueSubscriberToken: () => Promise.resolve({ token: 't' }) }))
vi.mock('openvidu-browser', () => ({
  OpenVidu: class {
    initSession() {
      return h.session
    }
  },
}))

// 토글 버튼(실 라이브/목에서 노출). aria-pressed는 토글 버튼에만 있다.
const toggle = (w: ReturnType<typeof mount>) => w.get('[aria-pressed]')

beforeEach(() => {
  vi.clearAllMocks()
  h.reset()
  h.isMock.value = true
})
afterEach(() => vi.restoreAllMocks())

describe('LiveStage 저대역폭 토글 (S15P11A704-378)', () => {
  it('실 모드: 토글로 영상을 끄면 subscribeToVideo(false)를 부르고, 재구독에도 유지된다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises() // connect(): 토큰 → OpenVidu import → initSession → connect

    // 판매자 스트림 수신 → 구독 시 현재 videoEnabled(true)로 적용
    h.emit('streamCreated', { stream: {} })
    await flushPromises()
    expect(h.subscribeToVideo).toHaveBeenLastCalledWith(true)

    // 토글: 영상 끔 → subscribeToVideo(false)
    await toggle(wrapper).trigger('click')
    expect(h.subscribeToVideo).toHaveBeenLastCalledWith(false)

    // 재연결 재구독: 껐던 상태 유지 → 새 구독에도 false
    h.emit('streamCreated', { stream: {} })
    await flushPromises()
    expect(h.subscribeToVideo).toHaveBeenLastCalledWith(false)
  })

  it('영상 끈 채 재연결(networkDisconnect)이면 재연결 배지와 오디오-온리 안내가 함께 뜬다(리뷰 1)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} }) // status='live', hasStream=true
    await flushPromises()

    await toggle(wrapper).trigger('click') // 영상 끔
    // 자동 재연결 진입 — 프레임 유지(hasStream), 그 사이 스트림 소멸(networkDisconnect)은 subscriber를 안 지운다
    h.emit('reconnecting')
    h.emit('streamDestroyed', { reason: 'networkDisconnect' })
    await flushPromises()

    // 배지(재연결 중)와 오디오-온리 안내가 둘 다 보인다 — "소리는 계속 들려요"만 남던 오해 제거
    expect(wrapper.text()).toContain('재연결 중')
    expect(wrapper.text()).toContain('오디오만 재생 중')
  })

  it('소멸된 구독에 토글해도 클릭 핸들러가 끊기지 않는다(리뷰 2 — SDK throw 방어)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    await flushPromises()

    h.subscribeToVideo.mockImplementationOnce(() => {
      throw new Error('disposed subscriber')
    })
    // throw해도 예외가 새어나오지 않고 videoEnabled는 뒤집혀 UI가 오디오-온리로 바뀐다
    await toggle(wrapper).trigger('click')
    expect(wrapper.text()).toContain('오디오만 재생 중')
  })

  it('목 모드: 토글이 오디오-온리 플레이스홀더로 전환하고 버튼 라벨이 바뀐다(subscriber 없어 SDK 무호출)', async () => {
    h.isMock.value = true
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises() // start(): status='mock'

    expect(toggle(wrapper).text()).toContain('영상 끄기')
    expect(wrapper.text()).not.toContain('오디오만 재생 중')

    await toggle(wrapper).trigger('click')

    expect(wrapper.text()).toContain('오디오만 재생 중')
    expect(toggle(wrapper).text()).toContain('영상 켜기')
    expect(h.subscribeToVideo).not.toHaveBeenCalled() // 목 모드는 subscriber가 null
  })
})
