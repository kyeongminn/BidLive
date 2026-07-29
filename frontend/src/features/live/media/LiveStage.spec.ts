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
  // connect()를 deferred로 둔다 — 실서버는 기존 퍼블리셔의 streamCreated를 동기 emit한 뒤 resolve하므로,
  // 그 순서(emit → resolve)를 재현하려면 테스트가 resolve 시점을 제어해야 한다. 기본 미완료라도 기존 테스트는
  // connect resolve를 안 기다리고 streamCreated 이후 상태만 보므로 영향이 없다.
  let resolveConnect: () => void = () => {}
  const session = {
    on: (ev: string, cb: (p: unknown) => void) => {
      handlers.set(ev, cb)
    },
    subscribe: () => subscriber,
    connect: () => new Promise<void>((r) => (resolveConnect = r)),
    disconnect: () => {},
  }
  return {
    isMock: { value: true },
    subscribeToVideo,
    session,
    emit: (ev: string, p?: unknown) => handlers.get(ev)?.(p),
    finishConnect: () => resolveConnect(),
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

// jsdom엔 Fullscreen API가 없어 document.fullscreenEnabled가 undefined다 — 컴포넌트는 그걸 feature-detect로
// 읽어 버튼을 감추므로(!136 리뷰 1), 기본값을 "지원하는 브라우저"로 두고 미지원은 개별 테스트에서 뒤집는다.
// setup에서 한 번만 읽는 값이라 mount 전에 세워야 한다.
const setFullscreenEnabled = (enabled: boolean) =>
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => enabled })

beforeEach(() => {
  vi.clearAllMocks()
  h.reset()
  h.isMock.value = true
  setFullscreenEnabled(true)
})
afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(document, 'fullscreenEnabled')
})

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

  it('이미 송출 중인 방 입장(connect resolve 전 streamCreated)에서 no-publisher로 덮이지 않는다 (리뷰 1)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises() // 토큰·import·session.on 등록, connect는 pending

    // 실서버 순서: connect가 resolve되기 전에 기존 퍼블리셔의 streamCreated가 동기 emit된다
    h.emit('streamCreated', { stream: {} })
    h.finishConnect()
    await flushPromises()

    // connect resolve 직후의 no-publisher가 방금 받은 스트림을 덮지 않아야 한다
    expect(wrapper.text()).not.toContain('아직 송출')

    play(wrapper)
    await flushPromises()
    expect(wrapper.find('[aria-pressed]').exists()).toBe(true) // 재생 시작 → live → 토글 노출
  })

  it('빈 방 입장(스트림 없이 connect 완료)이면 송출 전 안내가 뜬다 (S15P11A704-431)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises() // 토큰·import·session.on 등록, connect는 pending

    // 판매자가 아직 송출하지 않은 방 — streamCreated 없이 connect만 resolve된다.
    // 위 「이미 송출 중인 방 입장」이 잠근 조건의 반대 분기다(둘이 짝이라 함께 있어야 양쪽이 고정된다).
    h.finishConnect()
    await flushPromises()

    expect(wrapper.text()).toContain('판매자가 아직 송출을 시작하지 않았어요')
  })

  it('오디오-온리로 전환한 뒤 재송출되면 즉시 복구 가능하다(토글 유지) (리뷰 2)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises() // live

    await toggle(wrapper).trigger('click') // 영상 끔 → 오디오-온리(videoEnabled=false)

    // 판매자가 송출 종료(normal) 후 재송출 — 영상 꺼진 상태라 playing이 오지 않는다
    h.emit('streamDestroyed', {}) // networkDisconnect 아님 → stream-ended (S15P11A704-426)
    h.emit('streamCreated', { stream: {} }) // 재송출
    await flushPromises()

    // connecting에 갇히지 않고 즉시 live → 「영상 켜기」 토글이 남아 복구할 수 있다
    expect(toggle(wrapper).text()).toContain('영상 켜기')
  })
})

describe('LiveStage 시청 컨트롤 — 음소거·전체화면 (S15P11A704-423)', () => {
  it('음소거를 켜고 다시 끌 수 있다 — 421은 한 방향이라 되돌릴 수 없었다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const video = wrapper.find('video').element as HTMLVideoElement
    expect(video.muted).toBe(true) // 자동재생 정책 통과용 초기 음소거(S15P11A704-421)

    await wrapper.get('[aria-label="소리 켜기"]').trigger('click')
    expect(video.muted).toBe(false)
    // 421에선 버튼이 사라져 다시 줄일 방법이 시스템 볼륨뿐이었다 — 이제 반대 방향이 남는다
    expect(wrapper.find('[aria-label="음소거"]').exists()).toBe(true)

    await wrapper.get('[aria-label="음소거"]').trigger('click')
    expect(video.muted).toBe(true)
    expect(wrapper.find('[aria-label="소리 켜기"]').exists()).toBe(true)
  })

  it('전체화면 버튼이 스테이지 루트에 requestFullscreen을 요청한다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    // jsdom엔 Fullscreen API가 없다 — 루트에 직접 심어 호출 대상까지 확인한다
    const requestFullscreen = vi.fn(() => Promise.resolve())
    Object.assign(wrapper.element, { requestFullscreen })

    await wrapper.get('[aria-label="전체화면"]').trigger('click')
    expect(requestFullscreen).toHaveBeenCalledOnce()
  })

  it('브라우저 UI(ESC·F11)로 나가도 라벨이 실제 상태를 따라간다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const setFullscreenElement = (el: Element | null) =>
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el })
    try {
      // 클릭이 아니라 이벤트로 상태가 선다 — 클릭 시점에 뒤집으면 브라우저 UI 이탈과 어긋난다
      setFullscreenElement(wrapper.element)
      document.dispatchEvent(new Event('fullscreenchange'))
      await flushPromises()
      expect(wrapper.find('[aria-label="전체화면 종료"]').exists()).toBe(true)

      setFullscreenElement(null)
      document.dispatchEvent(new Event('fullscreenchange'))
      await flushPromises()
      expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(true)
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
    }
  })

  it('전체화면을 지원하지 않는 브라우저(iPhone Safari)에선 버튼을 감춘다', async () => {
    // requestFullscreen이 없으면 옵셔널 호출이 조용히 통과해 눌러도 아무 일이 없다 — 그래서 감춘다
    setFullscreenEnabled(false)
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(false)
    // 나머지 컨트롤은 그대로 살아 있어야 한다
    expect(wrapper.find('[aria-label="소리 켜기"]').exists()).toBe(true)
    expect(wrapper.find('[aria-pressed]').exists()).toBe(true)
  })

  it('내가 전체화면이 아니면 exitFullscreen을 부르지 않는다 — 남의 전체화면을 끄지 않는다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    // 다른 요소가 전체화면인 상황 — isFullscreen은 false다(내 루트가 아니므로)
    const exitFullscreen = vi.fn(() => Promise.resolve())
    const requestFullscreen = vi.fn(() => Promise.resolve())
    Object.assign(document, { exitFullscreen })
    Object.assign(wrapper.element, { requestFullscreen })
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => document.body,
    })
    try {
      await wrapper.get('[aria-label="전체화면"]').trigger('click')
      expect(exitFullscreen).not.toHaveBeenCalled()
      expect(requestFullscreen).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
      Reflect.deleteProperty(document, 'exitFullscreen')
    }
  })

  it('목 모드엔 오디오 컨트롤이 없다 — 소리가 없는 플레이스홀더다', async () => {
    h.isMock.value = true
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()

    expect(wrapper.find('[aria-label="소리 켜기"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="음소거"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(true) // 플레이스홀더 확대는 가능
  })
})

// no-publisher는 세 곳에서 세워진다(:167 connect resolve · :133 streamDestroyed · :144 reconnected).
// 426은 그중 "받다가 소멸"(:133)만 stream-ended로 가른다 — 셋을 한 곳에서 짝으로 고정해,
// 나중에 한 진입점만 고치고 나머지를 놓치는 일을 막는다(!133 리뷰 참고사항).
describe('LiveStage 송출 전 vs 송출 중단 구분 (S15P11A704-426)', () => {
  it('받다가 소멸하면(:133) 송출 전이 아니라 중단 안내로 갈린다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises() // live — 보고 있던 상태

    // 판매자 unpublish·이탈 등. 내 회선 끊김(networkDisconnect)이 아니라 재연결 경로가 아니다.
    h.emit('streamDestroyed', { reason: 'unpublish' })
    await flushPromises()

    expect(wrapper.text()).toContain('판매자 송출이 중단됐어요')
    // 방금까지 보던 방송인데 "아직 시작 안 함"으로 안내하던 것이 이 티켓의 증상이다
    expect(wrapper.text()).not.toContain('아직 송출을 시작하지 않았어요')
  })

  it('중단 뒤 재송출되면 자동 복귀한다 — 문구의 "다시 시작되면"이 사실이어야 한다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    h.emit('streamDestroyed', { reason: 'unpublish' })
    await flushPromises()
    expect(wrapper.text()).toContain('중단됐어요')

    h.emit('streamCreated', { stream: {} }) // 판매자 재송출
    play(wrapper)
    await flushPromises()

    expect(wrapper.text()).not.toContain('중단됐어요')
    expect(wrapper.find('[aria-pressed]').exists()).toBe(true) // live 복귀 → 토글 노출
  })

  // 아래 둘은 "정상 종료"와 "회선 재연결"이 겹칠 때의 경로다(!134 리뷰 1).
  // reconnecting이 status를 무조건 덮어 'stream-ended'가 지워지므로, 복귀 판정은 hasStream이 아니라
  // everHadStream("받은 적 있나")으로 해야 한다. 순서를 뒤집은 두 케이스를 함께 잠근다.
  it('중단된 뒤 회선 재연결이 돌아도 중단 안내를 유지한다 (everHadStream)', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises() // live

    h.emit('streamDestroyed', { reason: 'unpublish' }) // 정상 종료 → stream-ended
    await flushPromises()

    // 그 뒤 내 회선이 일시 끊겼다 복구된다 — 판매자 송출 종료와는 별개의 사이클이다
    h.emit('reconnecting')
    h.emit('reconnected')
    await flushPromises()

    expect(wrapper.text()).toContain('중단됐어요')
    expect(wrapper.text()).not.toContain('아직 송출을 시작하지 않았어요')
  })

  it('재연결 중에 판매자가 송출을 멈추면 복귀 후에도 중단 안내다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises() // live

    h.emit('reconnecting')
    h.emit('streamDestroyed', { reason: 'unpublish' }) // 재연결 중 판매자 종료
    h.emit('reconnected')
    await flushPromises()

    expect(wrapper.text()).toContain('중단됐어요')
    expect(wrapper.text()).not.toContain('아직 송출을 시작하지 않았어요')
  })

  it('스트림을 받은 적 없이 재연결되면(:144) 송출 전 안내를 유지한다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.finishConnect() // 빈 방 — streamCreated 없이 connect만 완료
    await flushPromises()

    h.emit('reconnecting')
    h.emit('reconnected')
    await flushPromises()

    // hasStream이 선 적 없으므로 "받다가 끊김"이 아니다 — 여전히 송출 전이다
    expect(wrapper.text()).toContain('판매자가 아직 송출을 시작하지 않았어요')
    expect(wrapper.text()).not.toContain('중단됐어요')
  })

  it('내 회선 끊김(networkDisconnect)은 중단 안내로 새지 않는다 — 재연결 경로 유지', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    h.emit('reconnecting')
    h.emit('streamDestroyed', { reason: 'networkDisconnect' })
    await flushPromises()

    // 프레임을 남긴 채 재연결 배지로 안내한다. 판매자는 계속 송출 중일 수 있으므로 중단이라 말하면 안 된다.
    expect(wrapper.text()).toContain('재연결 중')
    expect(wrapper.text()).not.toContain('중단됐어요')
  })
})

// iPhone Safari 전체화면 폴백 (S15P11A704-441).
// 표준 API가 없으면 423에서 버튼을 감췄는데(!136 리뷰 1), 그 결과 iPhone엔 전체화면이 아예 없었다.
// iPhone은 <video>의 비표준 webkitEnterFullscreen()만 준다 — 대상이 스테이지가 아니라 영상이다.
describe('LiveStage iPhone 전체화면 폴백 (S15P11A704-441)', () => {
  // 표준 미지원 + video에 webkit API가 있는 상태를 만든다. 지원 판정은 loadedmetadata에서 하므로 그때 발화시킨다.
  const iphone = async () => {
    setFullscreenEnabled(false)
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const video = wrapper.find('video').element
    const webkitEnterFullscreen = vi.fn()
    Object.assign(video, { webkitEnterFullscreen })
    video.dispatchEvent(new Event('loadedmetadata'))
    await flushPromises()
    return { wrapper, webkitEnterFullscreen }
  }

  it('표준 API가 없어도 webkit 폴백이 있으면 버튼을 다시 노출한다', async () => {
    const { wrapper } = await iphone()
    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(true)
  })

  it('폴백 경로는 스테이지가 아니라 video를 대상으로 한다', async () => {
    const { wrapper, webkitEnterFullscreen } = await iphone()
    const requestFullscreen = vi.fn(() => Promise.resolve())
    Object.assign(wrapper.element, { requestFullscreen })

    await wrapper.get('[aria-label="전체화면"]').trigger('click')

    expect(webkitEnterFullscreen).toHaveBeenCalledOnce()
    expect(requestFullscreen).not.toHaveBeenCalled() // 표준 경로로 새지 않는다
  })

  it('표준 API가 있으면 폴백을 쓰지 않는다 — 스테이지 전체화면이 더 많은 걸 담는다', async () => {
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const video = wrapper.find('video').element
    const webkitEnterFullscreen = vi.fn()
    Object.assign(video, { webkitEnterFullscreen })
    video.dispatchEvent(new Event('loadedmetadata'))
    const requestFullscreen = vi.fn(() => Promise.resolve())
    Object.assign(wrapper.element, { requestFullscreen })
    await flushPromises()

    await wrapper.get('[aria-label="전체화면"]').trigger('click')

    expect(requestFullscreen).toHaveBeenCalledOnce()
    expect(webkitEnterFullscreen).not.toHaveBeenCalled()
  })

  it('영상을 끈 오디오-온리에선 폴백 버튼을 감춘다 — 숨은 video는 전체화면에 못 들어간다', async () => {
    const { wrapper } = await iphone()
    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(true)

    await toggle(wrapper).trigger('click') // 영상 끔

    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(false)
  })

  // 433으로 프레임이 전체화면 대상을 슬롯 프롭으로 내주게 됐다. 표준 경로는 그것을 쓰지만
  // iOS 폴백의 대상은 <video>다 — 프레임이 준 컨테이너로는 iPhone 전체화면에 들어갈 수 없다.
  it('프레임이 대상을 내줘도 iOS 폴백은 video를 쓴다 (433과의 조합)', async () => {
    setFullscreenEnabled(false)
    h.isMock.value = false
    const frameTarget = document.createElement('div')
    const frameRequest = vi.fn(() => Promise.resolve())
    Object.assign(frameTarget, { requestFullscreen: frameRequest })

    const wrapper = mount(LiveStage, { props: { roomId: 1, fullscreenTarget: frameTarget } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    const video = wrapper.find('video').element
    const webkitEnterFullscreen = vi.fn()
    Object.assign(video, { webkitEnterFullscreen })
    video.dispatchEvent(new Event('loadedmetadata'))
    await flushPromises()

    await wrapper.get('[aria-label="전체화면"]').trigger('click')

    expect(webkitEnterFullscreen).toHaveBeenCalledOnce()
    expect(frameRequest).not.toHaveBeenCalled() // 프레임 컨테이너로 새지 않는다
  })

  it('표준도 webkit도 없으면 여전히 버튼이 없다 — 423의 결론을 유지한다', async () => {
    setFullscreenEnabled(false)
    h.isMock.value = false
    const wrapper = mount(LiveStage, { props: { roomId: 1 } })
    await flushPromises()
    h.emit('streamCreated', { stream: {} })
    play(wrapper)
    await flushPromises()

    expect(wrapper.find('[aria-label="전체화면"]').exists()).toBe(false)
  })
})
