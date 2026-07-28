// MEM-02 내 경매 목록 목 데이터 — 명세 「낙찰 받은/개최한/참여한 경매 조회」의 응답 예시 모양 그대로다.
// 세 응답의 필드가 서로 달라 배열도 셋으로 나뉜다 (`shared/api/myAuctions.ts`가 그대로 내려준다).
//
// 값은 마이페이지 카드가 그릴 분기를 전부 밟도록 골랐다:
//  - 낙찰: 할 일 있는 건(배송지 입력) / 완료된 건
//  - 개최: 종료·낙찰(발송 확인 대기) / **진행 중(LIVE)** / 대기 중(거래 없음) / 유찰
//  - 참여: 입찰 미낙찰 / 예측 적중 / 예측 미적중

import type { HostedAuction, ParticipatedAuction, WonAuction } from '@/shared/api/myAuctions'

// 목록 정렬은 서버가 최신순으로 준다 — 목도 그 순서로 둔다.
const day = 24 * 60 * 60 * 1000
const now = Date.now()
const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString()

export const mockWonAuctions: WonAuction[] = [
  {
    auctionId: 100,
    dealId: 300,
    productTitle: '키크론 Q1 Pro 기계식 키보드',
    imageUrl: null,
    sellerNickname: '서연***',
    finalPrice: 74_000,
    myFinalBid: 82_000,
    dealStatus: 'WAITING_ADDRESS',
    actionRequired: true,
    actionCode: 'SUBMIT_ADDRESS',
    actionLabel: '배송지 입력',
    snapshotUrl: null,
    endedAt: iso(2 * 60 * 60 * 1000),
  },
  {
    auctionId: 90,
    dealId: 280,
    productTitle: '한정판 피규어 미개봉',
    imageUrl: null,
    sellerNickname: '지훈***',
    finalPrice: 120_000,
    myFinalBid: 145_000,
    dealStatus: 'COMPLETED',
    actionRequired: false,
    actionCode: null,
    actionLabel: null,
    snapshotUrl: null,
    endedAt: iso(6 * day),
  },
]

export const mockHostedAuctions: HostedAuction[] = [
  {
    // 지금 송출 중인 방 — 호스트가 마이페이지에서 콘솔로 돌아갈 수 있어야 한다
    auctionId: 113,
    dealId: null,
    productTitle: '기계식 키보드 커스텀 풀빌드',
    imageUrl: null,
    roomStatus: 'LIVE',
    resultType: null,
    finalPrice: null,
    winnerNickname: null,
    dealStatus: null,
    actionRequired: false,
    actionCode: null,
    actionLabel: null,
    bidCount: 12,
    participantCount: 9,
    predictionParticipantCount: 18,
    scheduledAt: iso(20 * 60 * 1000),
    startedAt: iso(18 * 60 * 1000),
    endedAt: null,
  },
  {
    auctionId: 110,
    dealId: 310,
    productTitle: '라이카 M6 필름 바디',
    imageUrl: null,
    roomStatus: 'ENDED',
    resultType: 'SOLD',
    finalPrice: 480_000,
    winnerNickname: '준호***',
    dealStatus: 'WAITING_SHIPMENT',
    actionRequired: true,
    actionCode: 'CONFIRM_SHIPMENT',
    actionLabel: '발송 확인',
    bidCount: 12,
    participantCount: 9,
    predictionParticipantCount: 32,
    scheduledAt: iso(3 * day),
    startedAt: iso(3 * day - 120_000),
    endedAt: iso(3 * day - 900_000),
  },
  {
    auctionId: 111,
    dealId: null,
    productTitle: '빈티지 필름 카메라',
    imageUrl: null,
    roomStatus: 'WAITING',
    resultType: null,
    finalPrice: null,
    winnerNickname: null,
    dealStatus: null,
    actionRequired: false,
    actionCode: null,
    actionLabel: null,
    bidCount: 0,
    participantCount: 0,
    predictionParticipantCount: 4,
    scheduledAt: new Date(now + 40 * 60 * 1000).toISOString(),
    startedAt: null,
    endedAt: null,
  },
  {
    // 유찰 — 낙찰자가 없어 거래도 없다
    auctionId: 112,
    dealId: null,
    productTitle: '수제 도자기 다기 세트',
    imageUrl: null,
    roomStatus: 'ENDED',
    resultType: 'NO_BID',
    finalPrice: null,
    winnerNickname: null,
    dealStatus: null,
    actionRequired: false,
    actionCode: null,
    actionLabel: null,
    bidCount: 0,
    participantCount: 0,
    predictionParticipantCount: 7,
    scheduledAt: iso(9 * day),
    startedAt: iso(9 * day - 60_000),
    endedAt: iso(9 * day - 900_000),
  },
]

export const mockParticipatedAuctions: ParticipatedAuction[] = [
  {
    auctionId: 101,
    participationType: 'BID',
    productTitle: '노이즈 캔슬링 헤드폰',
    imageUrl: null,
    roomStatus: 'ENDED',
    resultType: 'SOLD',
    result: 'LOST',
    resultLabel: '미낙찰',
    finalPrice: 74_000,
    myFinalBid: 61_000,
    holdReleasedAmount: 61_000,
    predictedPrice: null,
    errorRate: null,
    errorBand: null,
    stakeAmount: null,
    payoutAmount: null,
    refundAmount: null,
    endedAt: iso(1 * day),
  },
  {
    auctionId: 102,
    participationType: 'PREDICTION',
    productTitle: '아트토이 굿즈 컬렉션 (3종)',
    imageUrl: null,
    roomStatus: 'ENDED',
    resultType: 'SOLD',
    result: 'HIT',
    resultLabel: '예측 적중',
    finalPrice: 51_000,
    myFinalBid: null,
    holdReleasedAmount: null,
    predictedPrice: 50_500,
    errorRate: 0.98,
    errorBand: 'WITHIN_1',
    stakeAmount: 500,
    payoutAmount: 2_500,
    refundAmount: null,
    endedAt: iso(2 * day),
  },
  {
    auctionId: 103,
    participationType: 'PREDICTION',
    productTitle: '미니 턴테이블 + LP 5장',
    imageUrl: null,
    roomStatus: 'ENDED',
    resultType: 'SOLD',
    result: 'MISS',
    resultLabel: '미적중',
    finalPrice: 128_000,
    myFinalBid: null,
    holdReleasedAmount: null,
    predictedPrice: 96_000,
    errorRate: 25,
    errorBand: 'MISS',
    stakeAmount: 300,
    payoutAmount: 0,
    refundAmount: null,
    endedAt: iso(4 * day),
  },
]

/**
 * 목 전이 반영 — 거래 액션을 마친 건은 낙찰·개최 목록에서도 액션이 사라지고 상태가 넘어간다(S15P11A704-337).
 *
 * 실 서버라면 「낙찰 받은/개최한 경매 조회」가 갱신된 `dealStatus`·`actionRequired`를 돌려주는데,
 * 목은 정적이라 「지금 할 일」에서만 반영되고 여기는 그대로 남는 비일관이 생긴다.
 * 같은 화면 안에서 어긋나 보이므로 목에서도 함께 넘긴다.
 */
export function clearMockAuctionAction(dealId: number, nextDealStatus: string): void {
  for (const item of [...mockWonAuctions, ...mockHostedAuctions]) {
    if (item.dealId !== dealId) continue
    item.actionRequired = false
    item.actionCode = null
    item.actionLabel = null
    item.dealStatus = nextDealStatus
  }
}
