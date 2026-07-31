import { beforeEach, describe, expect, it, vi } from 'vitest'
import { http } from '@/shared/api/http'
import { isApiError } from '@/shared/api/errors'
import { issuePublisherToken, issueSubscriberToken, type LiveTokenEnvelope } from './api'

// LIVE-01 미디어 토큰 봉투를 잠근다 (S15P11A704-521).
//
// 이 경로는 **실서버에서만 터졌다.** 응답이 `{ type, data }` 봉투인데 FE가 최상위 `token`을
// 읽고 있었고, 타입만 `{ token }`으로 붙어 있어 컴파일·목 모드는 멀쩡했다.
// 그래서 여기서 잠그는 것은 둘이다 — ① 봉투에서 꺼내는가 ② 옛 모양에 속지 않는가.
//
// 목 모드는 http에 닿지 않으므로(`isMockApi()` 조기 반환) 테스트는 실 모드 기준이다.

vi.mock('@/shared/api/mock', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/mock')>()),
  isMockApi: () => false,
}))

function envelope(role: 'PUBLISHER' | 'SUBSCRIBER', token: string): { data: LiveTokenEnvelope } {
  return {
    data: {
      type: role === 'PUBLISHER' ? 'LIVE_PUBLISHER_TOKEN_ISSUED' : 'LIVE_SUBSCRIBER_TOKEN_ISSUED',
      data: {
        roomId: '7',
        sessionId: 'ses_ABC',
        token,
        role,
        createdAt: '2026-07-31T09:00:00+09:00',
      },
    },
  }
}

describe('미디어 토큰 발급', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('시청자 — 봉투 안 data.token을 꺼낸다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(envelope('SUBSCRIBER', 'sub-token'))

    await expect(issueSubscriberToken(7)).resolves.toEqual({ token: 'sub-token' })
  })

  it('판매자 — 봉투 안 data.token을 꺼낸다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(envelope('PUBLISHER', 'pub-token'))

    await expect(issuePublisherToken(7)).resolves.toEqual({ token: 'pub-token' })
  })

  it('baseURL 기준 상대경로로 보낸다 — 미디어만 /rooms/{id}/live/* 다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(envelope('SUBSCRIBER', 't'))

    await issueSubscriberToken(7)
    expect(post.mock.calls[0][0]).toBe('/rooms/7/live/subscriber')

    post.mockResolvedValue(envelope('PUBLISHER', 't'))
    await issuePublisherToken(7)
    expect(post.mock.calls[1][0]).toBe('/rooms/7/live/publisher')
  })

  it('최상위 token만 있는 옛 모양에 속지 않는다 — 그대로 통과하면 session.connect(undefined)가 된다', async () => {
    // 봉투 이전의 FE 가정. 조용히 { token: undefined }를 돌려주면 실서버에서만 죽는다.
    vi.spyOn(http, 'post').mockResolvedValue({ data: { token: 'legacy-token' } })

    await expect(issueSubscriberToken(7)).rejects.toSatisfy(isApiError)
  })

  it('data.token이 빈 문자열이어도 던진다 — 빈 토큰으로는 세션에 붙지 못한다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(envelope('SUBSCRIBER', ''))

    await expect(issueSubscriberToken(7)).rejects.toSatisfy(isApiError)
  })
})
