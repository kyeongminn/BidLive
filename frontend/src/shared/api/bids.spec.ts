import { beforeEach, describe, expect, it, vi } from 'vitest'
import { placeBid } from './bids'
import { http } from './http'
import * as mockApi from './mock'
import { IDEMPOTENCY_KEY_HEADER } from './idempotency'

// BID-06 제출의 **실 모드 경로**를 잠근다 (S15P11A704-395).
//
// 여기서 잡는 것들은 전부 목 모드에서 안 드러난다 — 목은 http에 닿지도 않기 때문이다.
// 실제로 `/v1/auctions/...`로 적혀 최종 URL이 `/api/v1/v1/...`가 되던 버그가 그대로 머지됐고,
// 화면이 쓰지 않던 사본만 맞게 짜여 있었다(394 → 395).

function respond() {
  return {
    data: {
      auctionId: 7,
      myBidAmount: 30_000,
      previousBidAmount: null,
      additionalHoldAmount: 30_000,
      totalHeldAmount: 30_000,
      availableBalance: 70_000,
      submittedAt: '2026-07-29T00:00:00+09:00',
    },
  }
}

describe('placeBid — 실 모드', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(mockApi, 'isMockApi').mockReturnValue(false)
  })

  it('baseURL 기준 상대경로로 보낸다 — /v1을 또 붙이면 /api/v1/v1/...가 된다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await placeBid(7, { amount: 30_000 }, 'key-1')

    expect(post.mock.calls[0][0]).toBe('/auctions/7/bids')
  })

  it('금액을 본문에 싣는다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await placeBid(7, { amount: 30_000 }, 'key-1')

    expect(post.mock.calls[0][1]).toEqual({ amount: 30_000 })
  })

  it('넘겨받은 멱등키를 그대로 헤더에 싣는다 — 새로 만들면 재시도가 중복 입찰이 된다', async () => {
    // bid.idempotency_key가 NOT NULL UNIQUE라, 재시도마다 키가 바뀌면 서버는 별건으로 접수한다
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await placeBid(7, { amount: 30_000 }, 'retry-me')

    const config = post.mock.calls[0][2] as { headers?: Record<string, string> }
    expect(config.headers?.[IDEMPOTENCY_KEY_HEADER]).toBe('retry-me')
  })

  it('키를 생략하면 호출마다 다른 키를 만든다 — 생략은 "최초 시도"라는 뜻이다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await placeBid(7, { amount: 30_000 })
    await placeBid(7, { amount: 31_000 })

    const keyOf = (i: number) =>
      (post.mock.calls[i][2] as { headers?: Record<string, string> }).headers?.[
        IDEMPOTENCY_KEY_HEADER
      ]
    expect(keyOf(0)).toBeTruthy()
    expect(keyOf(0)).not.toBe(keyOf(1))
  })

  it('목 컨텍스트는 실 모드에서 요청에 새지 않는다 — 서버가 아는 값이다', async () => {
    const post = vi.spyOn(http, 'post').mockResolvedValue(respond())

    await placeBid(7, { amount: 30_000 }, 'key-1', {
      previousBidAmount: 20_000,
      availableBalance: 90_000,
    })

    expect(post.mock.calls[0][1]).toEqual({ amount: 30_000 })
  })
})

describe('placeBid — 목 모드', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(mockApi, 'isMockApi').mockReturnValue(true)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('http를 타지 않는다', async () => {
    const post = vi.spyOn(http, 'post')

    await placeBid(7, { amount: 30_000 }, 'key-1', {
      previousBidAmount: null,
      availableBalance: 50_000,
    })

    expect(post).not.toHaveBeenCalled()
  })

  it('컨텍스트가 없어도 잔액이 음수로 내려가지 않는다', async () => {
    // 지워진 옛 목에는 클램프가 있었다. 지금 유일한 호출부는 컨텍스트를 넘기지만
    // placeBid는 계약 레이어의 공개 함수라 다음 호출부가 그대로 밟는다.
    const result = await placeBid(7, { amount: 30_000 }, 'key-1')

    expect(result.availableBalance).toBe(0)
  })

  it('컨텍스트가 없으면 경고를 남긴다 — 조용히 넘기면 시연에서야 드러난다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await placeBid(7, { amount: 30_000 }, 'key-1')

    expect(warn).toHaveBeenCalledOnce()
  })

  it('직전 입찰가·잔액을 반영한다 — 상향 입찰의 홀드는 차액만 잡힌다', async () => {
    // 이 상태성이 없으면 시연에서 매번 첫 입찰로 보이고 잔액이 지갑과 어긋난다
    const result = await placeBid(7, { amount: 30_000 }, 'key-1', {
      previousBidAmount: 20_000,
      availableBalance: 90_000,
    })

    // 필드를 하나씩 보지 않고 응답 전체를 고정한다 — 계약 필드가 하나 빠져도
    // 값 몇 개만 확인하는 테스트는 그대로 통과한다(실제로 `totalHeldAmount`를 놓쳤다).
    expect(result).toEqual({
      auctionId: 7,
      myBidAmount: 30_000,
      previousBidAmount: 20_000,
      additionalHoldAmount: 10_000,
      totalHeldAmount: 30_000,
      availableBalance: 80_000,
      submittedAt: expect.any(String),
    })
  })
})
