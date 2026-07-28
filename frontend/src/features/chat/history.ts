// 채팅 과거 조회 (CHAT, S15P11A704-379) — 위로 스크롤 시 이전 메시지를 REST로 불러온다.
//
// ⚠️ 가정 계약 (S15P11A704-401 BE 확정 대기): 실 엔드포인트·커서·응답 shape가 아직 명세에 없다.
//    가정: GET /auctions/{auctionId}/chats?before=<messageId>&size=N → { messages: ChatMessageData[](오래된순), hasMore }.
//    ChatMessageData는 소켓 CHAT_MESSAGE.data와 동일하다고 본다(정규화는 handlers.toChatMessage 재사용).
//    401 확정 시 이 파일의 fetch·커서만 교체하면 상위(store·ChatPanel) 로직은 그대로다.
import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { toChatMessage } from '@/features/live/socket/handlers'
import type { ChatMessageData } from '@/features/live/socket/types'
import type { ChatMessage } from '@/stores/live'

export interface ChatHistoryPage {
  /** before 커서보다 이전 메시지들 — 오래된→최신(오름차순). */
  messages: ChatMessage[]
  /** 더 과거가 남았는지(실 모드는 서버가 판단). */
  hasMore: boolean
}

/** 응답 DTO(가정) — 소켓 CHAT_MESSAGE.data 배열 + hasMore. */
interface ChatHistoryResponse {
  messages: ChatMessageData[]
  hasMore: boolean
}

/**
 * `beforeMessageId`보다 이전 메시지 한 페이지를 조회한다.
 * @param beforeMessageId 현재 가진 가장 오래된 **확정** 메시지의 서버 id(ULID 문자열). 이보다 과거를 요청한다.
 */
export async function fetchChatHistory(
  roomId: number,
  beforeMessageId: string,
  size = 30,
): Promise<ChatHistoryPage> {
  if (isMockApi()) {
    await mockDelay()
    return mockOlderPage(size)
  }
  const { data } = await http.get<ChatHistoryResponse>(`/auctions/${roomId}/chats`, {
    params: { before: beforeMessageId, size },
  })
  return { messages: data.messages.map(toChatMessage), hasMore: data.hasMore }
}

// 목 데모용 합성 과거 페이지 — 호출할수록 더 과거의 size개를 오름차순(오래된→최신)으로 만든다. 데모라 before 커서는
// 쓰지 않고 모듈 카운터로 이어 붙인다. id는 실 ULID 대신 정렬 가능한 목 문자열(mock-o-*), 시각은 과거로 둔다.
// 계속 더 있는 것으로 둔다(실 종료(hasMore=false)는 BE가 판단하며, 테스트가 그 경로를 따로 검증한다).
let mockOlderLoaded = 0
function mockOlderPage(size: number): ChatHistoryPage {
  const messages: ChatMessage[] = []
  for (let i = 0; i < size; i += 1) {
    mockOlderLoaded += 1
    const seq = 10_000_000 - mockOlderLoaded // 호출이 거듭될수록 더 과거(작은 seq)
    messages.push({
      id: `mock-o-${String(seq).padStart(8, '0')}`,
      nickname: `이전유저${seq % 5}`,
      text: `지난 대화 메시지 #${seq}`,
      isQuestion: false,
      clientMessageId: null,
      maskedFields: [],
      // seq에서 파생한 결정적 시각(실 데이터는 서버값). 오래될수록 과거.
      createdAt: new Date(1_700_000_000_000 + seq).toISOString(),
    })
  }
  return { messages: messages.reverse(), hasMore: true } // push는 최신→과거 순이라 reverse해 오래된→최신으로
}
