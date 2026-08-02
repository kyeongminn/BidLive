import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findProductRejection } from './ai'
import { http } from './http'

// AI-04 차단 판정을 잠근다 (S15P11A704-560).
//
// 「REJECTED만 차단」은 눈에 안 보이는 정책이다 — 보류(NEEDS_REVIEW)까지 막도록 잘못 고치면
// 화면은 멀쩡해 보이는데 GMS가 흔들리는 날 방 개설이 통째로 멈춘다. 세 분기를 여기서 고정한다.

function respond(data: unknown) {
  return { data: { type: 'AI_INSPECTION_RESULT', data } }
}

function unit(verdict: string, reason: string | null = null) {
  return {
    verdict,
    imageUrl: null,
    flaggedCategories: [],
    maxScore: 0.9,
    reason,
    failureReason: null,
  }
}

describe('findProductRejection', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('baseURL 기준 상대경로로 입력을 그대로 보낸다', async () => {
    const post = vi
      .spyOn(http, 'post')
      .mockResolvedValue(
        respond({ verdict: 'PASSED', textResult: null, imageResults: [], inspectedAt: '' }),
      )

    await findProductRejection({
      title: '가죽 자켓',
      description: '정품',
      imageUrls: ['https://x/1.jpg'],
    })

    expect(post.mock.calls[0][0]).toBe('/ai/products/inspect')
    expect(post.mock.calls[0][1]).toEqual({
      title: '가죽 자켓',
      description: '정품',
      imageUrls: ['https://x/1.jpg'],
    })
  })

  it('PASSED면 차단하지 않는다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(
      respond({
        verdict: 'PASSED',
        textResult: unit('PASSED'),
        imageResults: [unit('PASSED')],
        inspectedAt: '',
      }),
    )

    expect(await findProductRejection({ title: '자켓' })).toBeNull()
  })

  it('REJECTED면 대표 사유 한 줄로 차단하고, 사진이면 몇 번째인지 붙인다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(
      respond({
        verdict: 'REJECTED',
        textResult: unit('PASSED'),
        imageResults: [unit('PASSED'), unit('REJECTED', '정품을 사칭한 로고가 확인됩니다.')],
        inspectedAt: '',
      }),
    )

    expect(await findProductRejection({ title: '짝퉁' })).toBe(
      '2번째 사진: 정품을 사칭한 로고가 확인됩니다. 다른 사진·문구로 수정해 주세요.',
    )
  })

  it('텍스트·사진이 함께 걸리면 텍스트 사유를 먼저 보여준다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(
      respond({
        verdict: 'REJECTED',
        textResult: unit('REJECTED', '금지된 품목명이 포함돼 있습니다.'),
        imageResults: [unit('REJECTED', '이미지에서 위조품이 확인됩니다.')],
        inspectedAt: '',
      }),
    )

    // 사진 순번을 붙이지 않는다 — 텍스트 판정에는 「N번째 사진」이 없다
    expect(await findProductRejection({ title: '짝퉁' })).toBe(
      '금지된 품목명이 포함돼 있습니다. 다른 사진·문구로 수정해 주세요.',
    )
  })

  it('REJECTED인데 사유가 비어 있어도 문구가 비지 않는다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(
      respond({ verdict: 'REJECTED', textResult: null, imageResults: [], inspectedAt: '' }),
    )

    expect(await findProductRejection({ title: '짝퉁' })).toBe(
      '등록할 수 없는 상품으로 판정됐어요. 다른 사진·문구로 수정해 주세요.',
    )
  })

  it('NEEDS_REVIEW는 통과시킨다 — GMS 장애가 200 + 보류로 오기 때문', async () => {
    vi.spyOn(http, 'post').mockResolvedValue(
      respond({
        verdict: 'NEEDS_REVIEW',
        textResult: {
          verdict: 'NEEDS_REVIEW',
          imageUrl: null,
          flaggedCategories: [],
          maxScore: 0,
          reason: null,
          failureReason: 'TIMEOUT',
        },
        imageResults: [],
        inspectedAt: '',
      }),
    )

    expect(await findProductRejection({ title: '자켓' })).toBeNull()
  })

  it('호출이 실패해도 통과시킨다 — fail-open (502 크레딧 소진·네트워크)', async () => {
    vi.spyOn(http, 'post').mockRejectedValue(new Error('boom'))

    expect(await findProductRejection({ title: '자켓' })).toBeNull()
    expect(console.warn).toHaveBeenCalled()
  })

  it('봉투가 무너져도 터지지 않고 통과시킨다 — 계약이 바뀌어도 방 개설은 계속돼야 한다', async () => {
    vi.spyOn(http, 'post').mockResolvedValue({ data: {} })

    expect(await findProductRejection({ title: '자켓' })).toBeNull()
    expect(console.warn).toHaveBeenCalled()
  })
})
