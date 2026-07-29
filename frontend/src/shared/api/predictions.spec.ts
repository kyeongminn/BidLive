import { beforeEach, describe, expect, it, vi } from 'vitest'
import { submitPrediction } from './predictions'
import { http } from './http'
import * as mockApi from './mock'
import { IDEMPOTENCY_KEY_HEADER } from './idempotency'

// PRED-01 제출의 **실 모드 경로**를 잠근다 (S15P11A704-395).
// 입찰과 달리 멱등키가 헤더가 아니라 **본문 필드**(`clientRequestId`)다 — 명세 그대로다.
// 헤더로 옮겨 보내면 서버는 키 없는 요청으로 보고, 방당 1회 제약과 겹쳐 재시도가 거절로 바뀐다.

function respond() {
  return {
    data: {
      predictionId: 1,
      auctionId: 7,
      predictedPrice: 50_000,
      stakeAmount: 1_000,
      status: 'PLACED',
      submittedAt: '2026-07-29T00:00:00+09:00',
    },
  }
}

describe('submitPrediction — 실 모드', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(mockApi, 'isMockApi').mockReturnValue(false)
  })

  it('baseURL 기준 상대경로로 보낸다 — /v1을 또 붙이면 /api/v1/v1/...가 된다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await submitPrediction(7, { predictedPrice: 50_000, stakeAmount: 1_000 }, 'req-1')

    expect(post.mock.calls[0][0]).toBe('/auctions/7/predictions')
  })

  it('clientRequestId를 본문에 싣는다 — 헤더가 아니다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await submitPrediction(7, { predictedPrice: 50_000, stakeAmount: 1_000 }, 'req-1')

    expect(post.mock.calls[0][1]).toEqual({
      predictedPrice: 50_000,
      stakeAmount: 1_000,
      clientRequestId: 'req-1',
    })
    const config = post.mock.calls[0][2] as { headers?: Record<string, string> } | undefined
    expect(config?.headers?.[IDEMPOTENCY_KEY_HEADER]).toBeUndefined()
  })

  it('키를 생략하면 호출마다 다른 키를 만든다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await submitPrediction(7, { predictedPrice: 50_000, stakeAmount: 1_000 })
    await submitPrediction(7, { predictedPrice: 51_000, stakeAmount: 1_000 })

    const idOf = (i: number) =>
      (post.mock.calls[i][1] as { clientRequestId: string }).clientRequestId
    expect(idOf(0)).toBeTruthy()
    expect(idOf(0)).not.toBe(idOf(1))
  })
})

describe('submitPrediction — 목 모드', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(mockApi, 'isMockApi').mockReturnValue(true)
  })

  it('http를 타지 않고 제출한 값을 돌려준다', async () => {
    const post = vi.spyOn(http, 'post')

    const result = await submitPrediction(
      7,
      { predictedPrice: 50_000, stakeAmount: 1_000 },
      'req-1',
    )

    expect(post).not.toHaveBeenCalled()
    expect(result).toMatchObject({ auctionId: 7, predictedPrice: 50_000, stakeAmount: 1_000 })
  })
})
