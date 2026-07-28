import { describe, expect, it } from 'vitest'
import { countLeadingRemoved } from './chatScroll'

// 앞단 트림 개수 판정(S15P11A704-392) — scrollTop 보정량 산출의 근거라 경계 조건을 고정한다.
describe('countLeadingRemoved', () => {
  it('상한 도달 후 1건 추가 — 앞에서 1개 트림', () => {
    expect(countLeadingRemoved(['a', 'b', 'c'], ['b', 'c', 'd'])).toBe(1)
  })

  it('앞에서 2개 트림', () => {
    expect(countLeadingRemoved(['a', 'b', 'c', 'd'], ['c', 'd', 'e'])).toBe(2)
  })

  it('상한 전 단순 추가 — 앞 트림 없음(next[0]=prev[0])', () => {
    expect(countLeadingRemoved(['a', 'b'], ['a', 'b', 'c'])).toBe(0)
  })

  it('제자리 교체(에코 승격 등) — 키 순서 그대로라 0', () => {
    expect(countLeadingRemoved(['a', 'b'], ['a', 'b'])).toBe(0)
  })

  it('전면 교체·초기화로 next[0]이 prev에 없으면 판정 불가 → 0(보정 안 함)', () => {
    expect(countLeadingRemoved(['a', 'b'], ['x', 'y'])).toBe(0)
  })

  it('빈 배열은 0', () => {
    expect(countLeadingRemoved([], ['a'])).toBe(0)
    expect(countLeadingRemoved(['a'], [])).toBe(0)
  })

  it('숫자 키(낙관 행 임시 id 등)도 동일하게 센다', () => {
    expect(countLeadingRemoved([-3, -2, -1], [-2, -1, 5])).toBe(1)
  })
})
