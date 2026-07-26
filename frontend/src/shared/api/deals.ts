// DEAL 거래 API (S15P11A704-336)
//
// 명세 근거
// - 내 거래 할 일: GET /api/v1/members/me/deals/todos   (MEM-02, 확정, 쿼리 없음)
//
// 판정은 **서버가 한다.** 별도 할 일 테이블 없이 `deal.status`와 내 거래 역할로 계산해서
// "내가 지금 처리해야 하는 것"만 내려준다 — 화면이 role·dealStatus 조합을 다시 따지지 않는다.
//
// 정렬도 서버가 정한다: `updatedAt` 오름차순(오래 묵은 할 일이 위).

import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { mockDealTodos } from '@/mocks/deals'
import type { Id, IsoDateTime } from '@/shared/api/types'

export const DEALS_PATH = {
  todos: '/members/me/deals/todos',
} as const

/** 이 거래에서 내 역할 */
export type DealRole = 'BUYER' | 'SELLER'

/** 명세가 열거한 액션 3종 */
export type DealActionCode = 'SUBMIT_ADDRESS' | 'CONFIRM_SHIPMENT' | 'CONFIRM_RECEIPT'

export interface DealTodo {
  dealId: Id
  auctionId: Id
  productTitle: string
  imageUrl: string | null
  role: DealRole
  dealStatus: string
  finalPrice: number
  actionCode: DealActionCode
  /** 버튼 문구 — 화면이 코드로 문구를 짜지 않는다 */
  actionLabel: string
  actionDescription: string
  /**
   * 서버가 주는 이동 경로(예: `/deals/300/address`).
   * ⚠️ 대응하는 FE 라우트가 아직 없다 — 거래 화면이 생기기 전까지 링크로 걸지 않는다.
   */
  actionPath: string
  endedAt: IsoDateTime
  updatedAt: IsoDateTime
  /** 수령 대기일 때만 값이 있다. 그 시각이 지나면 자동 구매 확정 */
  autoConfirmAt: IsoDateTime | null
}

export interface DealTodosResponse {
  totalCount: number
  items: DealTodo[]
}

/** MEM-02 지금 할 일 — 마이페이지 탭 배지(`totalCount`)와 목록을 함께 쓴다 */
export async function getDealTodos(): Promise<DealTodosResponse> {
  if (isMockApi()) {
    await mockDelay()
    return { totalCount: mockDealTodos.length, items: mockDealTodos }
  }
  const { data } = await http.get<DealTodosResponse>(DEALS_PATH.todos)
  return data
}
