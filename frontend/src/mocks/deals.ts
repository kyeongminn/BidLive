// DEAL 거래 할 일 목 데이터 — 「내 거래 할 일 조회」 응답 예시 모양 그대로다.
// 세 액션(배송지 입력 · 발송 확인 · 수령 확인)을 한 번씩 밟게 골랐고,
// `updatedAt` 오름차순(오래 묵은 것 먼저)이라는 서버 정렬 규칙도 목에서 지킨다.

import type { DealTodo } from '@/shared/api/deals'

const day = 24 * 60 * 60 * 1000
const now = Date.now()
const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString()

export const mockDealTodos: DealTodo[] = [
  {
    // 수령 대기 — 자동 확정 시각이 있는 유일한 상태다
    dealId: 302,
    auctionId: 102,
    productTitle: '빈티지 필름 카메라',
    imageUrl: null,
    role: 'BUYER',
    dealStatus: 'WAITING_RECEIPT',
    finalPrice: 210_000,
    actionCode: 'CONFIRM_RECEIPT',
    actionLabel: '수령 확인',
    actionDescription: '상품을 확인한 뒤 수령 확인을 완료해 주세요.',
    actionPath: '/deals/302/receipt',
    endedAt: iso(8 * day),
    updatedAt: iso(6 * day),
    autoConfirmAt: new Date(now + 1 * day).toISOString(),
  },
  {
    dealId: 301,
    auctionId: 101,
    productTitle: '한정판 피규어 미개봉',
    imageUrl: null,
    role: 'SELLER',
    dealStatus: 'WAITING_SHIPMENT',
    finalPrice: 120_000,
    actionCode: 'CONFIRM_SHIPMENT',
    actionLabel: '발송 확인',
    actionDescription: '상품을 발송한 뒤 발송 확인을 완료해 주세요.',
    actionPath: '/deals/301/shipment',
    endedAt: iso(2 * day),
    updatedAt: iso(1 * day),
    autoConfirmAt: null,
  },
  {
    dealId: 300,
    auctionId: 100,
    productTitle: '키크론 Q1 Pro 기계식 키보드',
    imageUrl: null,
    role: 'BUYER',
    dealStatus: 'WAITING_ADDRESS',
    finalPrice: 74_000,
    actionCode: 'SUBMIT_ADDRESS',
    actionLabel: '배송지 입력',
    actionDescription: '상품을 받을 배송지를 입력해 주세요.',
    actionPath: '/deals/300/address',
    endedAt: iso(2 * 60 * 60 * 1000),
    updatedAt: iso(90 * 60 * 1000),
    autoConfirmAt: null,
  },
]
