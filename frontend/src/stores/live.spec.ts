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
