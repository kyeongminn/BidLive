// CHAT-06 질문 큐 API (S15P11A704-70)
//
// 명세 근거
// - 질문 큐 조회:   GET    /api/v1/auctions/{auctionId}/questions   (호스트만, PENDING만, 커서 페이지)
// - 질문 항목 제거: DELETE /api/v1/auctions/{auctionId}/questions/{questionId}  (RESOLVED 전이, 204 멱등)
//
// ⚠️ 질문은 채팅 메시지와 **다른 엔티티**다. 식별자가 `questionId`(ULID 문자열)이고 `chat_message.id`와
//    다르므로, 큐를 채팅 버퍼에서 필터링해 만들면 안 된다 — 이 모듈이 단일 소스다.
// ⚠️ 상태는 PENDING → RESOLVED(호스트 처리) / FILTERED(룰 기반 필터)로 갈린다.
//    조회는 PENDING만 돌려주므로 프론트가 상태를 다시 거를 필요가 없다.
//
// 실시간 추가·제거는 WS(「질문 큐 수신」)가 담당한다 — 소켓 핸들러는 FE2 소유라 여기서 다루지 않는다.

import { http } from '@/shared/api/http'
import { isMockApi, mockCursorPage, mockDelay } from '@/shared/api/mock'
import type { CursorPage, CursorPageQuery, Id, IsoDateTime } from '@/shared/api/types'

export const questionsPath = (auctionId: Id) => `/auctions/${auctionId}/questions`

export interface QuestionQueueItem {
  /** ULID 문자열이다 — 숫자 id가 아니다 */
  questionId: string
  memberId: Id
  nickname: string
  content: string
  createdAt: IsoDateTime
}

/** 기본 20건, 최대 100건 (`INVALID_PAGE_SIZE`) */
export interface QuestionQueueQuery extends CursorPageQuery {
  size?: number
}

/** 목 질문 3건 — 큐가 비어 있지 않은 상태를 시연하기 위한 것 */
function mockQuestions(): QuestionQueueItem[] {
  const base = Date.now() - 5 * 60_000
  return [
    {
      questionId: '01J8W3P2N9KQ4T',
      memberId: 7,
      nickname: '서연',
      content: '스위치 윤활 되어 있나요?',
      createdAt: new Date(base).toISOString(),
    },
    {
      questionId: '01J8W3P2N9KQ5V',
      memberId: 12,
      nickname: '준호',
      content: '키캡 흠집 있으면 가까이서 보여주세요',
      createdAt: new Date(base + 40_000).toISOString(),
    },
    {
      questionId: '01J8W3P2N9KQ6W',
      memberId: 21,
      nickname: '민지',
      content: '보증서도 같이 오나요?',
      createdAt: new Date(base + 95_000).toISOString(),
    },
  ]
}

/**
 * CHAT-06 질문 큐 조회 — `createdAt ASC, questionId ASC` 안정 정렬로 PENDING만 온다.
 * 호스트가 아니면 `NOT_AUCTION_HOST`로 막힌다.
 */
export async function getQuestionQueue(
  auctionId: Id,
  query: QuestionQueueQuery = {},
): Promise<CursorPage<QuestionQueueItem>> {
  if (isMockApi()) {
    await mockDelay()
    return mockCursorPage(mockQuestions(), query, 20)
  }
  const { data } = await http.get<CursorPage<QuestionQueueItem>>(questionsPath(auctionId), {
    params: query,
  })
  return data
}

/**
 * CHAT-06 질문 답변 완료 — PENDING을 RESOLVED로 전이한다.
 * 이미 처리된 질문도 204로 성공하므로(멱등) 중복 클릭을 따로 막을 필요는 없다.
 */
export async function resolveQuestion(auctionId: Id, questionId: string): Promise<void> {
  if (isMockApi()) {
    await mockDelay(200)
    return
  }
  await http.delete<void>(`${questionsPath(auctionId)}/${questionId}`)
}
