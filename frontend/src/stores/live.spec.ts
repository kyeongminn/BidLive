import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { CHAT_OLDER_MAX, capChat, useLiveStore, type ChatMessage } from './live'

// 과거 조회(S15P11A704-379) — loadOlderChat이 동적 import하는 fetch를 대역으로 통제한다.
const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))
vi.mock('@/features/chat/history', () => ({ fetchChatHistory: fetchMock }))

// markChatFailed는 소켓 없이 스토어만으로 검증되는 순수 액션이다(S15P11A704-383).
// 재연결 대기 큐가 상한 초과·방 전환으로 폐기될 때 liveSocket이 통지하며, 폐기 통지가
// 렌더 상태보다 늦게 올 수 있어(행이 이미 CHAT_KEEP 밖으로 밀려남) '없으면 무시'가 핵심이다.
function chatRow(over: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'opt-t',
    nickname: '나',
    text: '안녕하세요',
    isQuestion: false,
    clientMessageId: 'c1',
    maskedFields: [],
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

// 상한 적용 시 낙관 행(pending/failed) 예외 처리(S15P11A704-399) — 순수 함수라 스토어 없이 검증한다.
const confirmed = (key: string): ChatMessage => chatRow({ clientMessageId: key, pending: false })
const pendingRow = (key: string): ChatMessage => chatRow({ clientMessageId: key, pending: true })
const failedRow = (key: string): ChatMessage =>
  chatRow({ clientMessageId: key, pending: false, failed: true })
const keys = (chat: ChatMessage[]) => chat.map((m) => m.clientMessageId)

describe('capChat', () => {
  it('상한 이하면 그대로 반환한다', () => {
    const chat = [confirmed('a'), confirmed('b')]
    expect(capChat(chat, 2)).toBe(chat)
  })

  it('낙관 행이 없으면 오래된 확정 메시지부터 버린다(종전 slice와 동일)', () => {
    expect(keys(capChat([confirmed('a'), confirmed('b'), confirmed('c')], 2))).toEqual(['b', 'c'])
  })

  it('보호 행(pending)은 상한에 안 세고, 초과 시 오래된 확정만 버린다', () => {
    // 상한 2, 확정 3(a·b·c) → 초과 1: 오래된 확정 'a'만 버림. pending 'x'는 상한에 안 셈 + 보호.
    expect(
      keys(capChat([pendingRow('x'), confirmed('a'), confirmed('b'), confirmed('c')], 2)),
    ).toEqual(['x', 'b', 'c'])
  })

  it('failed 행도 상한에서 제외하고 보호한다', () => {
    expect(
      keys(capChat([failedRow('y'), confirmed('a'), confirmed('b'), confirmed('c')], 2)),
    ).toEqual(['y', 'b', 'c'])
  })

  it('과거 조회(older) 행도 상한에서 제외하고 보호한다 — 라이브 한 건에 잘려나가지 않게(379 리뷰 1)', () => {
    const olderRow = (key: string) => chatRow({ clientMessageId: key, pending: false, older: true })
    // older 2 + 확정 3, 상한 2 → 확정 초과 1: 오래된 확정 'a'만 버림. older는 상한에 안 세고 보호.
    expect(
      keys(
        capChat(
          [olderRow('o1'), olderRow('o2'), confirmed('a'), confirmed('b'), confirmed('c')],
          2,
        ),
      ),
    ).toEqual(['o1', 'o2', 'b', 'c'])
  })

  it('버릴 확정 메시지가 없으면(전부 낙관 행) 상한을 넘겨도 유지한다 — 미전송을 잃지 않는다', () => {
    const chat = [pendingRow('x'), pendingRow('y'), pendingRow('z')]
    expect(keys(capChat(chat, 2))).toEqual(['x', 'y', 'z'])
  })
})

const serverRow = (id: number): ChatMessage =>
  chatRow({ id: String(id), clientMessageId: null, pending: false })

describe('useLiveStore.loadOlderChat (S15P11A704-379)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchMock.mockReset()
  })

  it('가장 오래된 확정 메시지 id를 커서로 조회해 앞에 붙이고 hasMore를 갱신한다', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [serverRow(100), serverRow(101)]
    fetchMock.mockResolvedValue({ messages: [serverRow(98), serverRow(99)], hasMore: false })

    await store.loadOlderChat()

    expect(fetchMock).toHaveBeenCalledWith(1, '100') // roomId, 가장 오래된 확정 id(ULID 문자열)
    expect(store.chat.map((m) => m.id)).toEqual(['98', '99', '100', '101']) // 앞에 prepend
    expect(store.chatHasMore).toBe(false)
    expect(store.chatLoadingOlder).toBe(false)
  })

  it('이미 있는 id는 제외한다(경계 겹침 dedup)', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [serverRow(100), serverRow(101)]
    fetchMock.mockResolvedValue({ messages: [serverRow(99), serverRow(100)], hasMore: true })

    await store.loadOlderChat()

    expect(store.chat.map((m) => m.id)).toEqual(['99', '100', '101']) // 100 중복 제외
  })

  it('로딩 중이면 무동작(중복 요청 방지)', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [serverRow(100)]
    store.chatLoadingOlder = true

    await store.loadOlderChat()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('더 없으면(!hasMore) 무동작', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [serverRow(100)]
    store.chatHasMore = false

    await store.loadOlderChat()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('확정 메시지가 없으면(낙관 행뿐) 조회 기준이 없어 무동작', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [pendingRow('x')] // 임시키 opt-N(pending) — 확정 커서 후보 아님

    await store.loadOlderChat()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('조회 실패는 조용히 삼키고 로딩 플래그를 되돌린다(재시도 가능)', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    store.chat = [serverRow(100)]
    fetchMock.mockRejectedValue(new Error('network'))

    await store.loadOlderChat()

    expect(store.chatLoadingOlder).toBe(false)
    expect(store.chatHasMore).toBe(true) // 유지 → 재스크롤 시 재시도
  })

  it('older 보관 상한(CHAT_OLDER_MAX)에 도달하면 더 안 불러온다(406 — 무한 누적 방어)', async () => {
    const store = useLiveStore()
    store.joinRoom(1)
    const older = Array.from({ length: CHAT_OLDER_MAX }, (_, i) => ({
      ...serverRow(1000 + i),
      older: true,
    }))
    store.chat = [...older, serverRow(3000)]
    fetchMock.mockResolvedValue({ messages: [serverRow(999)], hasMore: true })

    await store.loadOlderChat()

    expect(fetchMock).not.toHaveBeenCalled() // 상한 도달 → 조회 안 함
  })
})

describe('useLiveStore 전송 실패 조치 (S15P11A704-400)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('retryChat: 실패를 해제하고 같은 키·내용으로 재전송한다', () => {
    const store = useLiveStore()
    store.chat = [failedRow('c1')]

    store.retryChat('c1')

    expect(store.chat[0].failed).toBe(false)
    // pending은 sendChat과 동일하게 chatPublish 유무로 정해진다(리뷰 3) — 이 테스트는 전송 계층 미주입이라 false.
    expect(store.chat[0].pending).toBe(false)
    expect(store.chat[0].clientMessageId).toBe('c1') // 멱등 — 같은 키 재사용
    expect(store.chat[0].text).toBe('안녕하세요')
  })

  it('retryChat: 실패 상태가 아니면 무시', () => {
    const store = useLiveStore()
    store.chat = [confirmed('c1')]

    store.retryChat('c1')

    expect(store.chat[0].pending).toBeFalsy()
  })

  it('retryChat: 뮤트 중이면 무시한다(pending으로 안 바뀜 — 영구 「전송 중」·지울 수 없는 행 방지, 리뷰 1)', () => {
    const store = useLiveStore()
    store.chat = [failedRow('c1')]
    store.muted = true

    store.retryChat('c1')

    expect(store.chat[0].failed).toBe(true) // 그대로 실패
    expect(store.chat[0].pending).toBeFalsy()
  })

  it('dismissChatFailed: 실패 행만 제거하고 다른 행은 유지', () => {
    const store = useLiveStore()
    store.chat = [failedRow('c1'), confirmed('c2')]

    store.dismissChatFailed('c1')

    expect(store.chat.map((m) => m.clientMessageId)).toEqual(['c2'])
  })

  it('dismissChatFailed: 같은 키라도 실패 아닌 행은 안 지운다(확정 메시지 보호)', () => {
    const store = useLiveStore()
    store.chat = [confirmed('c1')]

    store.dismissChatFailed('c1')

    expect(store.chat).toHaveLength(1)
  })
})
