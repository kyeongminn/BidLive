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

// <video>의 playing 이벤트 발화 — 실 모드에서 status='live'는 실제 재생 시작 뒤에만 서므로(S15P11A704-421),
// 스트림 수신(streamCreated) 후 이걸 쳐야 live로 전환된다.
const play = (w: ReturnType<typeof mount>) =>
  w.find('video').element.dispatchEvent(new Event('playing'))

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
    play(wrapper) // 실제 재생 시작 → status='live'(토글 노출 조건)
    await flushPromises()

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
    h.emit('streamCreated', { stream: {} }) // hasStream=true
    play(wrapper) // 재생 시작 → status='live'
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
    play(wrapper) // 재생 시작 → status='live'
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

describe('LiveStage 자동재생·소리 켜기 (S15P11A704-421)', () => {
  it('스트림 수신 직후엔 아직 live가 아니고(영상 연결 중), playing 이벤트 뒤에야 live로 전환한다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()

    h.emit('streamCreated', { stream: {} })
    await flushPromises()
    // 재생 전 — 검은/멈춘 화면에 LIVE로 표시하지 않는다. 연결 중 오버레이 유지 + live 전용 토글 미노출.
    expect(wrapper.text()).toContain('영상에 연결 중')
    expect(wrapper.find('[aria-pressed]').exists()).toBe(false)

    play(wrapper)
    await flushPromises()
    // 실제 재생 시작 → LIVE 확정. 오버레이 사라지고 토글 노출.
    expect(wrapper.text()).not.toContain('영상에 연결 중')
    expect(wrapper.find('[aria-pressed]').exists()).toBe(true)
  })

  it('초기엔 음소거로 자동재생을 보장하고 「소리 켜기」로 음소거를 푼다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const video = wrapper.find('video').element as HTMLVideoElement
    expect(video.muted).toBe(true) // 자동재생 정책 통과용 초기 음소거

    await wrapper.get('[aria-label="소리 켜기"]').trigger('click')
    expect(video.muted).toBe(false) // 사용자 제스처로 오디오 켜짐
    expect(wrapper.find('[aria-label="소리 켜기"]').exists()).toBe(false) // 켜면 버튼 사라짐
  })
})
