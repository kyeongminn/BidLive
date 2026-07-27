// DEAL 거래 API (S15P11A704-336)
//
// 명세 근거
// - 내 거래 할 일:   GET   /api/v1/members/me/deals/todos              (MEM-02, 확정, 쿼리 없음)
// - 배송지 입력:     PATCH /api/v1/deals/{dealId}/shipping-address     (DEAL-05, 확정)
// - 판매자 발송 확인: POST  /api/v1/deals/{dealId}/shipment-confirmation (DEAL-05, 확정, 본문 없음)
// - 구매자 수령 확인: POST  /api/v1/deals/{dealId}/receipt-confirmation  (DEAL-05, 확정, 본문 없음)
//
// 판정은 **서버가 한다.** 별도 할 일 테이블 없이 `deal.status`와 내 거래 역할로 계산해서
// "내가 지금 처리해야 하는 것"만 내려준다 — 화면이 role·dealStatus 조합을 다시 따지지 않는다.
//
// 정렬도 서버가 정한다: `updatedAt` 오름차순(오래 묵은 할 일이 위).
//
// 에스크로 흐름: WAITING_ADDRESS → WAITING_SHIPMENT → WAITING_RECEIPT → COMPLETED.
// 각 단계를 넘기는 주체가 다르다(구매자 → 판매자 → 구매자) — 그 판정도 서버 몫이다.

import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import { mockDealTodos, removeMockDealTodo } from '@/mocks/deals'
import { clearMockAuctionAction } from '@/mocks/myAuctions'
import type { Id, IsoDateTime } from '@/shared/api/types'

export const DEALS_PATH = {
  todos: '/members/me/deals/todos',
  shippingAddress: (dealId: Id) => `/deals/${dealId}/shipping-address`,
  shipmentConfirmation: (dealId: Id) => `/deals/${dealId}/shipment-confirmation`,
  receiptConfirmation: (dealId: Id) => `/deals/${dealId}/receipt-confirmation`,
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
   * ⚠️ **쓰지 않는다**(S15P11A704-337). 와이어프레임에 거래 화면이 없어서 대응 라우트를 만들지 않았다 —
   *    배송지는 모달, 발송·수령은 확인 전이다. 분기는 `actionCode`로 한다. BE 조율 대상.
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
    // **복사해서** 준다. 목 배열을 그대로 넘기면 화면의 `ref`가 목 모듈 배열과 같은 객체가 되는데,
    // 전이 API가 그 원본을 splice해도 Vue 프록시를 거치지 않아 변경이 추적되지 않는다.
    // 그러면 `items.length`에 의존하는 computed(빈 상태 판정 등)가 낡은 값으로 굳는다(S15P11A704-337).
    return { totalCount: mockDealTodos.length, items: [...mockDealTodos] }
  }
  const { data } = await http.get<DealTodosResponse>(DEALS_PATH.todos)
  return data
}

// ── DEAL-05 에스크로 전이 3종 ──
//
// 셋 다 성공하면 그 건은 **내 할 일에서 빠진다** — 다음 단계의 주체가 상대이기 때문이다.
// 그래서 호출부는 응답을 화면에 그리기보다 목록을 다시 받는 쪽이 맞다.

/** 배송지. 명세 Request에 `memo`가 있으나 와이어프레임 모달에 필드가 없어 넣지 않는다(S15P11A704-337) */
export interface ShippingAddressRequest {
  receiverName: string
  contact: string
  postalCode: string
  address: string
  detailAddress: string
}

export interface SubmitShippingAddressResponse {
  dealId: Id
  status: string
  updatedAt: IsoDateTime
}

export interface ConfirmShipmentResponse {
  dealId: Id
  status: string
  shippedAt: IsoDateTime
  /** 발송 확인 시점에 서버가 정하는 자동 구매 확정 예정 시각 */
  autoConfirmAt: IsoDateTime
}

export interface ConfirmReceiptResponse {
  dealId: Id
  status: string
  /** 에스크로에서 판매자에게 지급된 금액 */
  sellerPayoutAmount: number
  completedAt: IsoDateTime
}

/** DEAL-05 배송지 입력 — 구매자만, `WAITING_ADDRESS`에서만. 성공 시 발송 대기로 넘어간다 */
export async function submitShippingAddress(
  dealId: Id,
  body: ShippingAddressRequest,
): Promise<SubmitShippingAddressResponse> {
  if (isMockApi()) {
    await mockDelay()
    removeMockDealTodo(dealId)
    clearMockAuctionAction(dealId, 'WAITING_SHIPMENT')
    return { dealId, status: 'WAITING_SHIPMENT', updatedAt: new Date().toISOString() }
  }
  const { data } = await http.patch<SubmitShippingAddressResponse>(
    DEALS_PATH.shippingAddress(dealId),
    body,
  )
  return data
}

/** DEAL-05 판매자 발송 확인 — 판매자만, `WAITING_SHIPMENT`에서만. 요청 본문 없음 */
export async function confirmShipment(dealId: Id): Promise<ConfirmShipmentResponse> {
  if (isMockApi()) {
    await mockDelay()
    removeMockDealTodo(dealId)
    clearMockAuctionAction(dealId, 'WAITING_RECEIPT')
    const now = Date.now()
    return {
      dealId,
      status: 'WAITING_RECEIPT',
      shippedAt: new Date(now).toISOString(),
      // 명세 예시가 발송 +7일이다
      autoConfirmAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    }
  }
  const { data } = await http.post<ConfirmShipmentResponse>(DEALS_PATH.shipmentConfirmation(dealId))
  return data
}

/**
 * DEAL-05 구매자 수령 확인 — 구매자만, `WAITING_RECEIPT`에서만. 요청 본문 없음.
 * **되돌릴 수 없다** — 에스크로 대금이 판매자 지갑으로 나가고 원장에 기록된다(명세: 동일 거래는 한 번만 지급).
 * 호출부에서 한 번 더 확인받는 이유다.
 */
export async function confirmReceipt(dealId: Id): Promise<ConfirmReceiptResponse> {
  if (isMockApi()) {
    await mockDelay()
    const paidOut = mockDealTodos.find((todo) => todo.dealId === dealId)?.finalPrice ?? 0
    removeMockDealTodo(dealId)
    clearMockAuctionAction(dealId, 'COMPLETED')
    return {
      dealId,
      status: 'COMPLETED',
      sellerPayoutAmount: paidOut,
      completedAt: new Date().toISOString(),
    }
  }
  const { data } = await http.post<ConfirmReceiptResponse>(DEALS_PATH.receiptConfirmation(dealId))
  return data
}
