import { beforeEach, describe, expect, it, vi } from 'vitest'

// 강제 종료 2단계 규칙을 잠근다 (S15P11A704-525).
//
// **되돌릴 수 없는 동작이라 한 번 더 받는다.** 무장이 새면 클릭 한 번에 남의 경매가 끝나고
// 입찰·예측이 전부 환급된다. `useDealAction.spec.ts`가 같은 규칙을 검증하는 본보기다.

vi.mock('@/shared/api/admin', () => ({
  forceEndAuction: vi.fn(),
}))

import { forceEndAuction } from '@/shared/api/admin'
import { useAdminForceEnd } from './useAdminForceEnd'

const forceEndMock = vi.mocked(forceEndAuction)

function ok() {
  return {
    auctionId: 1,
    status: 'ENDED',
    resultType: 'FORCED',
    endedAt: '2026-07-31T10:40:00Z',
  }
}

function apiError(status: number) {
  return { response: { status } }
}

describe('useAdminForceEnd', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  it('첫 클릭은 무장만 하고 서버를 부르지 않는다', () => {
    const action = useAdminForceEnd(() => {})

    action.arm(1, 'PROHIBITED_ITEM')

    expect(action.armedId.value).toBe(1)
    expect(forceEndMock).not.toHaveBeenCalled()
  })

  it('무장된 행을 한 번 더 누르면 그때 종료한다', async () => {
    forceEndMock.mockResolvedValue(ok())
    const action = useAdminForceEnd(() => {})

    action.arm(1, 'PROHIBITED_ITEM')
    await action.confirm(1)

    expect(forceEndMock).toHaveBeenCalledWith(1, { reason: 'PROHIBITED_ITEM' })
  })

  it('무장되지 않은 행은 confirm으로도 종료되지 않는다', async () => {
    const action = useAdminForceEnd(() => {})

    await action.confirm(1)

    expect(forceEndMock).not.toHaveBeenCalled()
  })

  it('다른 행을 무장하면 앞 행의 무장이 풀린다', () => {
    // 두 행이 동시에 무장돼 있으면 각각 한 번씩 눌러 둘 다 끝난다 —
    // 운영자는 2단계를 거쳤다고 느끼지 못한다 (useDealAction I-382와 같은 사고).
    const action = useAdminForceEnd(() => {})

    action.arm(1, 'PROHIBITED_ITEM')
    action.arm(2, 'FALSE_LISTING')

    expect(action.armedId.value).toBe(2)
  })

  it('5초가 지나면 무장이 자동으로 풀린다', () => {
    const action = useAdminForceEnd(() => {})

    action.arm(1, 'PROHIBITED_ITEM')
    vi.advanceTimersByTime(5_000)

    expect(action.armedId.value).toBeNull()
  })

  it('성공하면 그 행만 목록에서 지운다 — 전체를 다시 부르지 않는다', async () => {
    forceEndMock.mockResolvedValue(ok())
    const removed: number[] = []
    const action = useAdminForceEnd((id) => removed.push(Number(id)))

    action.arm(1, 'PROHIBITED_ITEM')
    await action.confirm(1)

    expect(removed).toEqual([1])
    expect(action.armedId.value).toBeNull()
  })

  it('409면 이미 끝난 방이라 행을 지운다', async () => {
    // 다른 운영자가 먼저 눌렀거나 정상 종료됐다. 목록에 남겨두면 계속 눌러도 계속 409다.
    forceEndMock.mockRejectedValue(apiError(409))
    const removed: number[] = []
    const action = useAdminForceEnd((id) => removed.push(Number(id)))

    action.arm(1, 'PROHIBITED_ITEM')
    await action.confirm(1)

    expect(removed).toEqual([1])
    expect(action.error.value).toContain('이미')
  })

  it('404도 행을 지운다', async () => {
    forceEndMock.mockRejectedValue(apiError(404))
    const removed: number[] = []
    const action = useAdminForceEnd((id) => removed.push(Number(id)))

    action.arm(1, 'PROHIBITED_ITEM')
    await action.confirm(1)

    expect(removed).toEqual([1])
  })

  it('그 밖의 실패는 행을 남기고 무장만 푼다', async () => {
    forceEndMock.mockRejectedValue(apiError(500))
    const removed: number[] = []
    const action = useAdminForceEnd((id) => removed.push(Number(id)))

    action.arm(1, 'PROHIBITED_ITEM')
    await action.confirm(1)

    expect(removed).toEqual([])
    expect(action.armedId.value).toBeNull()
    expect(action.errorId.value).toBe(1)
  })
})
