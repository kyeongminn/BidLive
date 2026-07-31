import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

// 운영자 콘솔 화면 (S15P11A704-525).
//
// 렌더 스냅샷을 늘리지 않는다 — 여기서 잡는 건 **깨져도 조용한 것** 셋이다:
// 행이 사라진 뒤의 종료 오류, 탭 전환 시 무장 해제, 403의 정상 안내.

vi.mock('@/shared/api/admin', () => ({
  getAdminReports: vi.fn(),
  forceEndAuction: vi.fn(),
}))
vi.mock('@/shared/api/rooms', () => ({ getAuctionRooms: vi.fn() }))

/** 라우터 흉내 — 쿼리가 정본이고 화면은 그 사본이라는 규약을 그대로 재현한다 */
const currentQuery = ref<Record<string, string>>({})

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<typeof import('vue-router')>('vue-router')
  return {
    ...actual,
    useRoute: () => ({
      get query() {
        return currentQuery.value
      },
      fullPath: '/admin',
    }),
    useRouter: () => ({
      replace: (to: { query: Record<string, string> }) => {
        currentQuery.value = to.query
        return Promise.resolve()
      },
      push: () => Promise.resolve(),
    }),
  }
})

import { forceEndAuction, getAdminReports } from '@/shared/api/admin'
import { getAuctionRooms } from '@/shared/api/rooms'
import AdminView from './AdminView.vue'

const reportsMock = vi.mocked(getAdminReports)
const roomsMock = vi.mocked(getAuctionRooms)
const forceEndMock = vi.mocked(forceEndAuction)

function reported(auctionId: number, title: string) {
  return {
    auctionId,
    title,
    thumbnailUrl: null,
    sellerNickname: '서연***',
    status: 'LIVE',
    reportCount: 7,
    reasonCounts: [{ reasonCode: 'PROHIBITED_ITEM', count: 5 }],
    latestReportedAt: '2026-07-31T10:31:00+09:00',
  }
}

/** 인터셉터를 거치지 않은 raw axios 모양 — `extractApiErrorStatus`가 이것도 읽는다 */
function apiError(status: number) {
  return { response: { status } }
}

async function mountAdmin() {
  const wrapper = mount(AdminView)
  await flushPromises()
  return wrapper
}

/** 강제 종료 버튼(1단계·2단계 겸용). 사유 안내문에는 같은 문구가 없어 버튼만 걸린다 */
function forceEndButtons(wrapper: Awaited<ReturnType<typeof mountAdmin>>) {
  return wrapper.findAll('button').filter((button) => button.text().includes('종료'))
}

describe('AdminView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    currentQuery.value = {}
    reportsMock.mockResolvedValue({
      items: [reported(1, '빈티지 카메라'), reported(2, '기계식 키보드')],
      nextCursor: null,
      hasNext: false,
    })
    roomsMock.mockResolvedValue({
      items: [],
      nextCursor: null,
      hasNext: false,
    } as unknown as Awaited<ReturnType<typeof getAuctionRooms>>)
  })

  it('행이 사라지는 409 오류를 목록 바깥에 그린다', async () => {
    // 409는 그 행을 목록에서 지우므로 `errorId`가 null이다. 행 밑에만 그리면
    // 「이미 종료된 경매예요」가 **영영 렌더되지 않는다**.
    forceEndMock.mockRejectedValue(apiError(409))
    const wrapper = await mountAdmin()

    await forceEndButtons(wrapper)[0].trigger('click')
    await forceEndButtons(wrapper)[0].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('이미 종료된 경매예요')
    expect(wrapper.text()).not.toContain('빈티지 카메라')
  })

  it('탭을 바꾸면 2단계 무장이 풀린다', async () => {
    // 안 풀면 한 탭에서 1회 + 다른 탭에서 1회로 두 번째 클릭이 곧바로 강제 종료가 된다
    // (`useDealAction`이 S15P11A704-382에서 겪은 사고).
    roomsMock.mockResolvedValue({
      items: [
        {
          auctionId: 1,
          title: '빈티지 카메라',
          thumbnailUrl: null,
          sellerNickname: '서연***',
          status: 'LIVE',
        },
      ],
      nextCursor: null,
      hasNext: false,
    } as unknown as Awaited<ReturnType<typeof getAuctionRooms>>)
    const wrapper = await mountAdmin()

    await forceEndButtons(wrapper)[0].trigger('click')
    expect(wrapper.text()).toContain('한 번 더 눌러 종료')

    await wrapper.findAll('[role="tab"]')[1].trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('한 번 더 눌러 종료')
    expect(forceEndMock).not.toHaveBeenCalled()
  })

  it('403이면 「권한이 없어요」를 그린다 — 비ADMIN 진입의 정상 경로다', async () => {
    reportsMock.mockRejectedValue(apiError(403))
    const wrapper = await mountAdmin()

    expect(wrapper.text()).toContain('권한이 없어요')
    expect(wrapper.text()).toContain('운영자 계정으로 로그인해 주세요')
    // 다시 눌러도 같은 결과라 재시도 버튼을 두지 않는다
    expect(wrapper.text()).not.toContain('다시 시도')
  })
})
