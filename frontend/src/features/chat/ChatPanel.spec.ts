import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useLiveStore, type ChatMessage } from '@/stores/live'
import ChatPanel from './ChatPanel.vue'

// 앞단 트림 스크롤 보정(S15P11A704-392)의 실제 효과 검증. jsdom은 레이아웃을 계산하지 않으므로
// offsetTop·scrollHeight·clientHeight·scrollTop을 스텁해 "위로 읽는 중 앞단이 잘리면 잘린 높이만큼
// scrollTop이 줄어드는가"를 결정론적으로 확인한다(브라우저 없이 커버 못 하던 부분).

function msg(key: string): ChatMessage {
  return {
    id: -1,
    nickname: '나',
    text: key,
    isQuestion: false,
    clientMessageId: key, // key로 식별
    moderationStatus: null,
    isDeleted: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  }
}

// 열의 각 행 offsetTop을 인덱스*rowH로, 컨테이너 geometry를 스텁한다. scrollTop은 backing 변수로 읽기/쓰기.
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

let live: ReturnType<typeof useLiveStore>

beforeEach(() => {
  setActivePinia(createPinia())
  live = useLiveStore()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ChatPanel — 앞단 트림 스크롤 보정 (S15P11A704-392)', () => {
  it('위로 읽는 중 앞단이 1건 잘리면 잘린 높이만큼 scrollTop을 줄여 읽던 위치를 고정한다', async () => {
    live.chat = [msg('a'), msg('b'), msg('c')]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    // 위로 읽는 중: scrollHeight1000 - scrollTop500 - clientHeight300 = 200 ≥ 40 → 바닥 아님
    const geo = stubGeometry(wrapper, {
      rowHeight: 20,
      scrollTop: 500,
      scrollHeight: 1000,
      clientHeight: 300,
    })

    // 상한 트림 재현 — 앞(a) 잘리고 뒤(d) 추가
    live.chat = [msg('b'), msg('c'), msg('d')]
    await flushPromises()

    // 잘린 a의 높이(첫 생존 b의 offsetTop 20 - a의 0)만큼 감소: 500 - 20 = 480
    expect(geo.scrollTop).toBe(480)
  })

  it('바닥 근처에서 읽는 중이면 보정하지 않고 바닥으로 내려간다(기존 경로 불변)', async () => {
    live.chat = [msg('a'), msg('b'), msg('c')]
    const wrapper = mount(ChatPanel, { props: { roomId: 1 } })
    await flushPromises()

    // 바닥 근처: 1000 - 990 - 300 < 40 (음수)
    const geo = stubGeometry(wrapper, {
      rowHeight: 20,
      scrollTop: 990,
      scrollHeight: 1000,
      clientHeight: 300,
    })

    live.chat = [msg('b'), msg('c'), msg('d')]
    await flushPromises()

    // 보정(-20) 대신 scrollToBottom(=scrollHeight)로 간다
    expect(geo.scrollTop).toBe(1000)
  })
})
