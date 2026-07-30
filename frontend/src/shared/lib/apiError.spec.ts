import { describe, expect, it } from 'vitest'
import { extractApiErrorCode, extractApiErrorStatus } from './apiError'
import { ApiError } from '@/shared/api/errors'

// `http.ts`의 인터셉터가 모든 실패를 `ApiError`로 감싸 던지는데, 이 유틸은 raw axios 모양
// (`error.response.data.code`)만 보고 있었다 — 화면에 도달하는 값에는 `response`가 없어서
// **항상 null을 돌려줬다.** 입찰 거절 사유·예측 배타 잠금·결과 확정 전 판정이 전부 일반 오류로
// 뭉개졌고, 목 모드에서는 서버 코드가 올 일이 없어 드러나지 않았다 (S15P11A704-511).

describe('extractApiErrorCode', () => {
  it('ApiError의 코드를 읽는다 — 화면에 실제로 도달하는 모양이다', () => {
    const error = new ApiError('하한가보다 낮아요', {
      status: 409,
      code: 'BID_BELOW_RESERVE_PRICE',
    })

    expect(extractApiErrorCode(error)).toBe('BID_BELOW_RESERVE_PRICE')
  })

  it('인터셉터를 거치지 않은 raw axios 오류도 읽는다', () => {
    const error = { response: { data: { code: 'AUCTION_NOT_FOUND' } } }

    expect(extractApiErrorCode(error)).toBe('AUCTION_NOT_FOUND')
  })

  it('중첩된 error.code 래핑도 읽는다 — 서버 오류 바디 규격이 확정 전이다', () => {
    const error = { response: { data: { error: { code: 'NOT_AUCTION_SELLER' } } } }

    expect(extractApiErrorCode(error)).toBe('NOT_AUCTION_SELLER')
  })

  it('코드가 없으면 null이다 — 네트워크 오류는 서버 코드가 없다', () => {
    expect(extractApiErrorCode(new Error('Network Error'))).toBeNull()
    expect(extractApiErrorCode(null)).toBeNull()
    expect(extractApiErrorCode({ response: {} })).toBeNull()
  })
})

describe('extractApiErrorStatus', () => {
  it('ApiError의 상태를 읽는다', () => {
    const error = new ApiError('아직 결과가 확정되지 않았습니다.', {
      status: 409,
      code: 'PREDICTION_RESULT_NOT_AVAILABLE',
    })

    expect(extractApiErrorStatus(error)).toBe(409)
  })

  it('raw axios 오류의 상태도 읽는다', () => {
    expect(extractApiErrorStatus({ response: { status: 425 } })).toBe(425)
  })

  it('응답이 없으면 null이다', () => {
    expect(extractApiErrorStatus(new Error('boom'))).toBeNull()
  })
})
