import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useLiveStore, type ChatMessage } from './live'

// markChatFailed는 소켓 없이 스토어만으로 검증되는 순수 액션이다(S15P11A704-383).
// 재연결 대기 큐가 상한 초과·방 전환으로 폐기될 때 liveSocket이 통지하며, 폐기 통지가
// 렌더 상태보다 늦게 올 수 있어(행이 이미 CHAT_KEEP 밖으로 밀려남) '없으면 무시'가 핵심이다.
function chatRow(over: Partial<ChatMessage>): ChatMessage {
  return {
    id: -1,
    nickname: '나',
    text: '안녕하세요',
    isQuestion: false,
    clientMessageId: 'c1',
    moderationStatus: null,
    isDeleted: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    pending: true,
    ...over,
  }
}

describe('useLiveStore.markChatFailed', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('clientMessageId가 일치하는 대기 행을 pending 해제 + failed로 바꾼다', () => {
    const store = useLiveStore()
    store.chat = [chatRow({ clientMessageId: 'c1', pending: true })]

    store.markChatFailed('c1')

    expect(store.chat[0].pending).toBe(false)
    expect(store.chat[0].failed).toBe(true)
  })

  it('이미 밀려나 없는 clientMessageId는 조용히 무시하고 다른 행을 건드리지 않는다', () => {
    const store = useLiveStore()
    store.chat = [chatRow({ clientMessageId: 'other', pending: true })]

    store.markChatFailed('gone')

    expect(store.chat).toHaveLength(1)
    expect(store.chat[0].pending).toBe(true)
    expect(store.chat[0].failed).toBeUndefined()
  })
})

// CHAT-01·06 전송(S15P11A704-204). 낙관 반영·멱등키·가드를 스토어만으로 검증한다(전송 계층 미주입 = 목 모드).
describe('useLiveStore.sendChat', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('내용을 trim해 낙관 행으로 추가하고 clientMessageId를 붙인다(목 모드는 pending=false)', () => {
    const store = useLiveStore()
    store.chat = []

    store.sendChat('  하이  ')

    expect(store.chat).toHaveLength(1)
    expect(store.chat[0].text).toBe('하이') // 앞뒤 공백 제거
    expect(store.chat[0].clientMessageId).toBeTruthy() // 멱등키 부여
    // pending=false는 chatPublish(stores/live.ts 모듈 변수)가 null이라 성립한다. createPinia()로 리셋되지
    // 않는 모듈 상태라, 이 파일은 connect()를 부르지 않아 항상 null이다 — 나중에 같은 파일에 연결 테스트가
    // 붙으면 실행 순서에 따라 이 단정이 깨질 수 있으니, 그땐 connect 후 setChatDroppedHandler(null) 등으로 격리할 것.
    expect(store.chat[0].pending).toBe(false)
  })

  it('보낼 때마다 새 clientMessageId를 발급한다(멱등 단위 분리)', () => {
    const store = useLiveStore()
    store.chat = []

    store.sendChat('첫째')
    store.sendChat('둘째')

    expect(store.chat).toHaveLength(2)
    expect(store.chat[0].clientMessageId).not.toBe(store.chat[1].clientMessageId)
  })

  it('뮤트 중이면 전송하지 않는다(낙관 행도 안 올린다)', () => {
    const store = useLiveStore()
    store.chat = []
    store.muted = true

    store.sendChat('안녕')

    expect(store.chat).toHaveLength(0)
  })

  it('공백만 있으면 전송하지 않는다', () => {
    const store = useLiveStore()
    store.chat = []

    store.sendChat('   ')

    expect(store.chat).toHaveLength(0)
  })
})
