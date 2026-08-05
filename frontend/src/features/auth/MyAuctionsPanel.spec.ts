// LIVE-06 낙찰 순간 스냅샷 표시 (S15P11A704-705).
//
// MEM-02 낙찰 목록은 `snapshotUrl`을 예전부터 받고 있었는데 카드가 그리지 않아 화면에 없는 값이었다.
// 스냅샷이 없는 낙찰 건도 정상이라(판매자가 캡처를 못 올린 경우) 두 분기를 다 잠근다 —
// 없을 때 `<img :src="null">`을 그리면 카드마다 깨진 이미지 아이콘이 뜬다.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import MyAuctionsPanel from './MyAuctionsPanel.vue'
import type { WonAuction } from '@/shared/api/myAuctions'

const { getWonAuctionsMock } = vi.hoisted(() => ({ getWonAuctionsMock: vi.fn() }))
vi.mock('@/shared/api/myAuctions', async () => {
  const actual =
    await vi.importActual<typeof import('@/shared/api/myAuctions')>('@/shared/api/myAuctions')
  return {
    ...actual,
    getWonAuctions: getWonAuctionsMock,
    getHostedAuctions: vi.fn().mockResolvedValue({ items: [], nextCursor: null, hasNext: false }),
    getParticipatedAuctions: vi
      .fn()
      .mockResolvedValue({ items: [], nextCursor: null, hasNext: false }),
  }
})

const wonAuction: WonAuction = {
  auctionId: 100,
  dealId: 900,
  productTitle: '빈티지 카메라',
  imageUrl: null,
  sellerNickname: '김**',
  finalPrice: 74_000,
  myFinalBid: 82_000,
  dealStatus: 'PAYMENT_COMPLETED',
  snapshotUrl: null,
  endedAt: '2026-08-01T12:00:00Z',
  actionRequired: false,
  actionCode: null,
  actionLabel: null,
}

const mountPanel = () =>
  mount(MyAuctionsPanel, {
    props: {
      confirmingDealId: null,
      pendingDealId: null,
      actionError: null,
      errorDealId: null,
    },
    global: { stubs: { RouterLink: true } },
  })

const snapshotImage = (wrapper: ReturnType<typeof mountPanel>) =>
  wrapper.findAll('img').filter((img) => img.attributes('alt') === '낙찰 순간 스냅샷')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MyAuctionsPanel — 낙찰 카드 스냅샷', () => {
  it('스냅샷 URL이 있으면 썸네일을 그린다', async () => {
    getWonAuctionsMock.mockResolvedValue({
      items: [{ ...wonAuction, snapshotUrl: 'https://cdn.example.com/snapshots/100.jpg' }],
      nextCursor: null,
      hasNext: false,
    })

    const wrapper = mountPanel()
    await flushPromises()

    const image = snapshotImage(wrapper)
    expect(image).toHaveLength(1)
    expect(image[0].attributes('src')).toBe('https://cdn.example.com/snapshots/100.jpg')
  })

  it('스냅샷이 없으면 이미지를 얹지 않는다 — 카드는 그대로 나온다', async () => {
    getWonAuctionsMock.mockResolvedValue({
      items: [wonAuction],
      nextCursor: null,
      hasNext: false,
    })

    const wrapper = mountPanel()
    await flushPromises()

    expect(snapshotImage(wrapper)).toHaveLength(0)
    expect(wrapper.text()).toContain('빈티지 카메라')
  })
})
