import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { CHAT_OLDER_MAX, useLiveStore, type ChatMessage } from '@/stores/live'
import ChatPanel from './ChatPanel.vue'

// older 보관 상한(406) 검증용 — 상한만큼의 older 행 배열.
const olderRowsAtCap = (): ChatMessage[] =>
  Array.from({ length: CHAT_OLDER_MAX }, (_, i) => ({
    ...msg('x'),
    id: `srv-${1000 + i}`,
    clientMessageId: null,
    older: true,
  }))

// 앞단 트림 스크롤 보정(S15P11A704-392) — 피처 감지 두 경로를 검증한다.
// jsdom은 레이아웃을 계산하지 않으므로 offsetTop·scrollHeight·clientHeight·scrollTop을 스텁한다.

function msg(key: string): ChatMessage {
  return {
    id: `opt-${key}`,
    nickname: '나',
    text: key,
    isQuestion: false,
    clientMessageId: key, // key로 식별
    maskedFields: [],
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

// 각 data-chat-row의 offsetTop을 형제 중 index*rowHeight로 동적 계산하는 프로토타입 스텁 — prepend로 행이
// 재정렬돼도 측정이 맞다(과거 조회 앵커링 검증용). afterEach에서 원복한다.
let restoreOffsets: (() => void) | null = null
function stubDynamicRowOffsets(rowHeight: number) {
  const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      if (!this.hasAttribute?.('data-chat-row') || !this.parentElement) return 0
      return (
        Array.from(this.parentElement.querySelectorAll('[data-chat-row]')).indexOf(this) * rowHeight
      )
    },
  })
  restoreOffsets = () => {
    if (desc) Object.defineProperty(HTMLElement.prototype, 'offsetTop', desc)
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetTop
    restoreOffsets = null
  }
}

// overflow-anchor 지원 여부 강제 — ChatPanel이 setup에서 CSS.supports를 읽으므로 mount 전에 stub한다.
function setAnchorSupport(supported: boolean) {
  vi.stubGlobal('CSS', { supports: () => supported })
}

// 각 행 offsetTop을 인덱스*rowHeight로, 컨테이너 geometry를 스텁한다. scrollTop은 backing 변수로 읽기/쓰기.
function stubGeometry(
  wrapper: VueWrapper,
  opts: { rowHeight: number; scrollTop: number; scrollHeight: number; clientHeight: number },
) {
  const rows = wrapper.findAll('[data-chat-row]')
  rows.forEach((r, i) => {
    Object.defineProperty(r.element, 'offsetTop', {
      get: () => i * opts.rowHeight,
      configurable: true,
    })
  })
  const listEl = rows[0].element.parentElement as HTMLElement
  const state = { scrollTop: opts.scrollTop }
  Object.defineProperty(listEl, 'scrollHeight', {
    get: () => opts.scrollHeight,
    configurable: true,
  })
  Object.defineProperty(listEl, 'clientHeight', {
    get: () => opts.clientHeight,
    configurable: true,
  })
  Object.defineProperty(listEl, 'scrollTop', {
    get: () => state.scrollTop,
    set: (v: number) => {
      state.scrollTop = v
    },
    configurable: true,
  })
  return state
}

// 위로 읽는 중(바닥 아님) geometry로 마운트하고, 앞(a) 잘리고 뒤(d) 추가되는 상한 트림을 재현한다.
async function mountAndTrim(supported: boolean, scrollTop: number) {
  setAnchorSupport(supported)
  const live = useLiveStore()
  live.chat = [msg('a'), msg('b'), msg('c')]
  const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
  await flushPromises()
  const geo = stubGeometry(wrapper, {
    rowHeight: 20,
    scrollTop,
    scrollHeight: 1000,
    clientHeight: 300,
  })
  live.chat = [msg('b'), msg('c'), msg('d')]
  await flushPromises()
  return geo
}

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  restoreOffsets?.()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ChatPanel — 앞단 트림 스크롤 보정 (S15P11A704-392)', () => {
  it('overflow-anchor 미지원(Safari): 위로 읽는 중 앞단 1건 트림 시 잘린 높이만큼 scrollTop을 줄인다', async () => {
    // 1000 - 500 - 300 = 200 ≥ 40 → 바닥 아님. 잘린 a 높이(b.offsetTop 20 - a.offsetTop 0)만큼 감소.
    const geo = await mountAndTrim(false, 500)
    expect(geo.scrollTop).toBe(480)
  })

  it('미지원 + 낙관 행이 맨 앞: 중간 확정 메시지가 사라져도(capChat 399) 그 높이만큼 보정한다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [msg('f'), msg('c1'), msg('c2')] // f = 앞에 눌러앉은 낙관 행 자리(키만 중요)
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()
    const geo = stubGeometry(wrapper, {
      rowHeight: 20,
      scrollTop: 500,
      scrollHeight: 1000,
      clientHeight: 300,
    })
    // capChat이 f를 건너뛰고 중간 확정 c1(index 1)을 버린 결과 — next[0]은 여전히 f라 앞단 연속 판정으론 0이 나오는 케이스
    live.chat = [msg('f'), msg('c2'), msg('d')]
    await flushPromises()
    // c1이 차지하던 높이(row[2].offsetTop 40 - row[1] 20 = 20)만큼 감소 → 시야 고정
    expect(geo.scrollTop).toBe(480)
  })

  it('overflow-anchor 지원(Chrome·FF): 네이티브 앵커링에 맡기고 수동 보정하지 않는다', async () => {
    // 같은 상황이지만 지원 브라우저 → 수동 보정을 건너뛰어 scrollTop을 안 건드린다(멀쩡한 경로 무변경).
    const geo = await mountAndTrim(true, 500)
    expect(geo.scrollTop).toBe(500)
  })

  it('바닥 근처면 보정 대신 scrollToBottom (지원 여부 무관)', async () => {
    // 1000 - 990 - 300 < 40 → 바닥 근처. 보정(-20)이 아니라 scrollToBottom(=scrollHeight).
    const geo = await mountAndTrim(false, 990)
    expect(geo.scrollTop).toBe(1000)
  })
})

describe('ChatPanel — 과거 조회 (S15P11A704-379)', () => {
  it('상단 근처로 스크롤하면 loadOlderChat을 호출한다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [msg('a')]
    const spy = vi.spyOn(live, 'loadOlderChat').mockResolvedValue()
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    // jsdom scrollTop 기본 0 ≤ 80 + hasMore 기본 true → 트리거
    await wrapper.get('.overflow-y-auto').trigger('scroll')

    expect(spy).toHaveBeenCalled()
  })

  it('과거 메시지를 앞에 붙이면 그 높이만큼 scrollTop을 늘려 읽던 위치를 고정한다(미지원 경로)', async () => {
    setAnchorSupport(false)
    stubDynamicRowOffsets(20)
    const live = useLiveStore()
    live.chat = [msg('a'), msg('b'), msg('c')]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    // 위로 읽는 중: 1000 - 200 - 300 = 500 ≥ 40 → 바닥 아님
    const listEl = wrapper.get('.overflow-y-auto').element as HTMLElement
    const st = { v: 200 }
    Object.defineProperty(listEl, 'scrollTop', {
      get: () => st.v,
      set: (x: number) => {
        st.v = x
      },
      configurable: true,
    })
    Object.defineProperty(listEl, 'scrollHeight', { get: () => 1000, configurable: true })
    Object.defineProperty(listEl, 'clientHeight', { get: () => 300, configurable: true })

    // 과거 2건 prepend
    live.chat = [msg('o1'), msg('o2'), msg('a'), msg('b'), msg('c')]
    await flushPromises()

    // 앞에 붙은 2행 높이(40)만큼 scrollTop 증가 → 읽던 위치 고정
    expect(st.v).toBe(240)
  })
})

describe('ChatPanel — 전송 실패 행 조치 (S15P11A704-400)', () => {
  it('실패 행에 재시도·닫기 버튼을 렌더하고 클릭 시 store 액션을 부른다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [{ ...msg('c1'), failed: true }]
    const retry = vi.spyOn(live, 'retryChat').mockImplementation(() => {})
    const dismiss = vi.spyOn(live, 'dismissChatFailed').mockImplementation(() => {})
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    const byText = (t: string) => wrapper.findAll('button').find((b) => b.text() === t)
    const retryBtn = byText('다시 시도')
    const dismissBtn = byText('닫기')
    if (!retryBtn || !dismissBtn) throw new Error('재시도/닫기 버튼을 찾지 못함')

    await retryBtn.trigger('click')
    expect(retry).toHaveBeenCalledWith('c1')

    await dismissBtn.trigger('click')
    expect(dismiss).toHaveBeenCalledWith('c1')
  })

  it('뮤트 중이면 다시 시도 버튼이 비활성화된다(리뷰 1)', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [{ ...msg('c1'), failed: true }]
    live.muted = true
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    const retryBtn = wrapper.findAll('button').find((b) => b.text() === '다시 시도')
    if (!retryBtn) throw new Error('다시 시도 버튼을 찾지 못함')
    expect((retryBtn.element as HTMLButtonElement).disabled).toBe(true)
  })

  it('닫기로 지운 프레임은 트림 스크롤 보정을 건너뛴다(리뷰 2)', async () => {
    setAnchorSupport(false)
    stubDynamicRowOffsets(20)
    const live = useLiveStore()
    live.chat = [{ ...msg('c1'), failed: true }, msg('a'), msg('b')]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    // 위로 읽는 중: 1000 - 100 - 300 = 600 ≥ 40 → 바닥 아님
    const listEl = wrapper.get('.overflow-y-auto').element as HTMLElement
    const st = { v: 100 }
    Object.defineProperty(listEl, 'scrollTop', {
      get: () => st.v,
      set: (x: number) => {
        st.v = x
      },
      configurable: true,
    })
    Object.defineProperty(listEl, 'scrollHeight', { get: () => 1000, configurable: true })
    Object.defineProperty(listEl, 'clientHeight', { get: () => 300, configurable: true })

    const dismissBtn = wrapper.findAll('button').find((b) => b.text() === '닫기')
    if (!dismissBtn) throw new Error('닫기 버튼을 찾지 못함')
    await dismissBtn.trigger('click')

    expect(live.chat.map((m) => m.clientMessageId)).toEqual(['a', 'b']) // 실제 제거됨
    expect(st.v).toBe(100) // 지운 행(20px) 보정 안 함 → scrollTop 그대로
  })
})

describe('ChatPanel — 검열 표시 (S15P11A704-413)', () => {
  it('maskedFields가 있으면 서버가 가린 content를 그대로 렌더하고 중립 「검열됨」 힌트를 붙인다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [{ ...msg('c1'), text: '이런 **', maskedFields: ['content'] }]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    expect(wrapper.text()).toContain('이런 **') // 서버본 그대로 노출(FE 재가공 없음)
    expect(wrapper.text()).toContain('검열됨')
  })

  it('maskedFields가 비면 검열 힌트를 붙이지 않는다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = [{ ...msg('c1'), text: '평범한 인사', maskedFields: [] }]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    expect(wrapper.text()).toContain('평범한 인사')
    expect(wrapper.text()).not.toContain('검열됨')
  })
})

describe('ChatPanel — 개인 검열 경고 토스트 (S15P11A704-414)', () => {
  it('MODERATION_WARNING.message를 그대로 토스트로 표시하고 reason 코드는 노출하지 않는다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    live.moderationWarning = {
      id: 1,
      reason: 'OFF_PLATFORM_TRADE',
      message: '외부 거래 유도는 제한됩니다.',
      messageId: 'srv-1',
    }
    await flushPromises()

    expect(wrapper.text()).toContain('외부 거래 유도는 제한됩니다.') // 서버 표시 문구 그대로
    expect(wrapper.text()).not.toContain('OFF_PLATFORM_TRADE') // 공개 enum(코드)은 미노출
    wrapper.unmount()
  })

  it('message가 비면 안전한 폴백 문구로 대체한다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    live.moderationWarning = { id: 1, reason: 'x', message: '', messageId: null }
    await flushPromises()

    expect(wrapper.text()).toContain('검열 경고를 받았어요')
    wrapper.unmount()
  })
})

describe('ChatPanel — 과거 보관 상한 (S15P11A704-406)', () => {
  it('older 보관 상한 도달 시 「여기까지만」 안내를 띄운다(서버엔 더 있어 "처음이에요"와 구분)', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = olderRowsAtCap() // chatHasMore는 초기값 true → 서버엔 더 있음
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    expect(wrapper.text()).toContain('여기까지만 불러왔어요')
    expect(wrapper.text()).not.toContain('대화의 처음이에요')
  })

  it('older 보관 상한이면 상단 스크롤에도 loadOlderChat을 안 부른다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    live.chat = olderRowsAtCap()
    const spy = vi.spyOn(live, 'loadOlderChat').mockResolvedValue()
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    await wrapper.get('.overflow-y-auto').trigger('scroll') // scrollTop 0 ≤ 80 + hasMore true지만 상한이라 안 부름

    expect(spy).not.toHaveBeenCalled()
  })
})

describe('ChatPanel — Enter 전송 · IME 조합 가드 (S15P11A704-420)', () => {
  function enterOn(wrapper: VueWrapper, opts: KeyboardEventInit = {}): KeyboardEvent {
    // Vue의 @keydown.enter.exact 리스너를 실제 KeyboardEvent로 친다 — isComposing은 생성자 옵션으로만
    // 설정 가능해(trigger 옵션 병합으로는 read-only라 안 먹음) native dispatch로 검증한다.
    // 이벤트를 반환해 defaultPrevented(= preventDefault 호출 여부)까지 단정한다.
    const evt = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
      ...opts,
    })
    wrapper.get('textarea').element.dispatchEvent(evt)
    return evt
  }

  it('조합이 아닌 Enter는 전송하고 기본 동작(줄바꿈)을 막는다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    const send = vi.spyOn(live, 'sendChat').mockImplementation(() => {})
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    await wrapper.get('textarea').setValue('안녕하세요')
    const evt = enterOn(wrapper)
    await flushPromises()

    expect(send).toHaveBeenCalledWith('안녕하세요', false)
    expect(evt.defaultPrevented).toBe(true) // 줄바꿈 방지 — .prevent 제거 후 핸들러가 직접 막는다
  })

  it('IME 조합 중 Enter(isComposing)는 전송하지 않고 기본 동작(조합 확정)을 막지 않는다', async () => {
    setAnchorSupport(false)
    const live = useLiveStore()
    const send = vi.spyOn(live, 'sendChat').mockImplementation(() => {})
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    await wrapper.get('textarea').setValue('안녕하세')
    const evt = enterOn(wrapper, { isComposing: true })
    await flushPromises()

    expect(send).not.toHaveBeenCalled() // 미완성 문장 전송 방지
    expect(evt.defaultPrevented).toBe(false) // 조합 확정을 막지 않는다(이 수정의 절반)
  })
})
