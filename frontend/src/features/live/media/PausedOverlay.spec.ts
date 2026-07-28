import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useLiveStore } from '@/stores/live'
import PausedOverlay from './PausedOverlay.vue'

// 일시정지 유예 카운트다운(S15P11A704-410). useCountdown이 Date.now()를 쓰므로 fake timer로 고정해 결정적으로 본다.
const FIXED = new Date('2026-01-01T00:00:00.000Z').getTime()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(FIXED)
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

describe('PausedOverlay — 유예 카운트다운 (S15P11A704-410)', () => {
  it('PAUSED + graceEndAt면 남은 유예를 서버 권위 카운트다운으로 표시한다', () => {
    const live = useLiveStore()
    live.auctionStatus = 'PAUSED'
    live.serverOffset = 0
    live.pausedGraceEndAt = FIXED + 90_000 // 90s → 01:30

    const wrapper = mount(PausedOverlay)

    expect(wrapper.text()).toContain('남은 유예')
    expect(wrapper.text()).toContain('01:30')
    wrapper.unmount()
  })

  it('serverOffset을 반영한다(규칙 5 — 서버 기준)', () => {
    const live = useLiveStore()
    live.auctionStatus = 'PAUSED'
    live.serverOffset = 30_000 // 서버가 클라보다 30s 빠름 → 남은 유예가 그만큼 짧게
    live.pausedGraceEndAt = FIXED + 90_000 // 90 - 30 = 60s → 01:00

    const wrapper = mount(PausedOverlay)

    expect(wrapper.text()).toContain('01:00')
    wrapper.unmount()
  })

  it('유예 만료(남은 0)면 종료 처리 안내로 바뀐다', () => {
    const live = useLiveStore()
    live.auctionStatus = 'PAUSED'
    live.serverOffset = 0
    live.pausedGraceEndAt = FIXED - 5_000 // 이미 지남 → 0

    const wrapper = mount(PausedOverlay)

    expect(wrapper.text()).toContain('곧 종료 처리')
    expect(wrapper.text()).not.toContain('남은 유예')
    wrapper.unmount()
  })

  it('graceEndAt·serverOffset 미수신이면 폴백 문구(카운트다운 없음)', () => {
    const live = useLiveStore()
    live.auctionStatus = 'PAUSED'
    live.pausedGraceEndAt = null // 미수신(BE 예정) 또는 serverOffset null

    const wrapper = mount(PausedOverlay)

    expect(wrapper.text()).toContain('잠시 기다려 주세요')
    expect(wrapper.text()).not.toContain('남은 유예')
    wrapper.unmount()
  })

  it('PAUSED가 아니면 렌더하지 않는다', () => {
    const live = useLiveStore()
    live.auctionStatus = 'LIVE'

    const wrapper = mount(PausedOverlay)

    expect(wrapper.text()).toBe('')
    wrapper.unmount()
  })
})
