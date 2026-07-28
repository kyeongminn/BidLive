// PNT 포인트 지갑·원장 API (S15P11A704-59)
//
// 명세 근거
// - 지갑 조회:   GET  /api/v1/members/me/wallets                (PNT-01, 거래+베팅 한 번에)
// - 원장 조회:   GET  /api/v1/members/me/point-ledgers          (PNT-02, 커서 페이지)
// - 충전:        POST /api/v1/members/me/wallets/trade/charge   (PNT-01, `Idempotency-Key`)
// - 환불(출금):  POST /api/v1/members/me/wallets/trade/refunds  (PNT-01, `Idempotency-Key`)
//
// ⚠️ 스키마 메모(`docs/04` §3.5)와 어긋나는 지점이 둘 있다 — 명세를 따랐다.
//  1. 지갑 필드가 `balance`(총 보유) / `heldAmount` / `availableAmount`이고
//     `availableAmount = balance - heldAmount`다. 스토어의 `availableBalance`는 `availableAmount`에,
//     `tradeTotal` getter는 `balance`에 대응한다.
//  2. 원장이 **한 엔드포인트로 통합**돼 있다. 단 행 자체는 `docs/04`가 전제한 것과 같은
//     **2델타 구조**다(2026-07-27 개정) — 한때 단일 `amount`였던 것이 되돌아왔다.

import { http } from '@/shared/api/http'
import { idempotent } from '@/shared/api/idempotency'
import { isMockApi, mockCursorPage, mockDelay } from '@/shared/api/mock'
import { mockBettingLedger, mockTradeLedger, mockWallets } from '@/mocks/wallet'
import type { CursorPage, CursorPageQuery, Id, IsoDateTime } from '@/shared/api/types'
import { toIsoDateTime } from '@/shared/api/types'

export const WALLETS_PATH = {
  wallets: '/members/me/wallets',
  ledgers: '/members/me/point-ledgers',
  charge: '/members/me/wallets/trade/charge',
  refunds: '/members/me/wallets/trade/refunds',
} as const

export type WalletType = 'TRADE' | 'BETTING'

/** 지갑 1개의 잔액 3종. 화면은 `availableAmount`와 `heldAmount`를 **따로** 보여준다 */
export interface WalletBalance {
  /** 총 보유액 */
  balance: number
  /** 입찰·베팅으로 사용이 제한된 금액 */
  heldAmount: number
  /** 지금 새 요청에 쓸 수 있는 금액 (= balance - heldAmount) */
  availableAmount: number
}

export interface MyWalletsResponse {
  /** 입찰·낙찰 결제용. 충전·환불 대상 */
  tradeWallet: WalletBalance
  /** 예측 전용 무료 재화. 충전·환불·상호 전환이 없다 */
  bettingWallet: WalletBalance
}

/** 원장 거래 유형 (명세 쿼리 파라미터가 열거한 8종. "등"이 붙어 있어 늘어날 수 있다) */
export type PointTransactionType =
  'CHARGE' | 'HOLD' | 'RELEASE' | 'SETTLEMENT' | 'REFUND' | 'GRANT' | 'BET' | 'PAYOUT'

/**
 * 증감 원인 도메인. 명세 「referenceType 전체 값」 표의 7값이 전부다 —
 * *"위 표에 없는 `referenceType`을 추가하려면 이 명세와 프론트 표시 정책을 함께 갱신한다"*.
 */
export type PointReferenceType =
  'BID' | 'AUCTION' | 'DEAL' | 'PREDICTION' | 'PAYMENT' | 'REWARD' | 'ADMIN'

/**
 * 원장 1행. **두 재화(가용·보류)가 각각 얼마나 움직였는지를 부호 있는 값으로** 준다.
 *
 * 명세 「조회·표시 규칙」이 홀드 표현을 못박았다:
 *   입찰 홀드 = `availableChange < 0`, `heldChange > 0` (같은 행)
 *   보류 해제 = `availableChange > 0`, `heldChange < 0`
 * 즉 홀드·해제 행은 **두 값의 합이 0**이라 "증감 없음"으로 보이면 안 된다 —
 * 화면은 합이 아니라 이동으로 그린다(`features/wallet/ledgerLabel.ts`).
 */
export interface PointLedgerEntry {
  ledgerId: Id
  walletType: WalletType
  transactionType: PointTransactionType
  /** 가용 포인트 증감. 증가는 양수, 감소는 음수, 변동 없음은 0 */
  availableChange: number
  /** 보류 포인트 증감. 같은 규칙 */
  heldChange: number
  /** 이 행 처리 **직후**의 가용 잔액 */
  availableBalanceAfter: number
  /** 이 행 처리 직후의 보류 잔액 */
  heldBalanceAfter: number
  /**
   * 행에 표시할 설명 문구. **서버가 `transactionType`과 `referenceType`으로 생성한다** —
   * 명세: *"프론트가 enum을 조합해 만들지 않는다"*. 화면은 이 문자열을 그대로 출력한다.
   */
  description: string
  referenceType: PointReferenceType
  /** 원인 도메인의 식별자. 직접 지급 등 연결 대상이 없으면 null */
  referenceId: Id | null
  createdAt: IsoDateTime
}

export interface PointLedgerQuery extends CursorPageQuery {
  /** 생략하면 두 지갑을 모두 조회한다 */
  walletType?: WalletType
  transactionType?: PointTransactionType
}

export interface TradeChargeResponse {
  walletType: 'TRADE'
  chargedAmount: number
  balance: number
  heldAmount: number
  availableAmount: number
  ledgerId: Id
  chargedAt: IsoDateTime
}

export interface TradeRefundResponse {
  walletType: 'TRADE'
  refundedAmount: number
  balance: number
  heldAmount: number
  availableAmount: number
  ledgerId: Id
  refundedAt: IsoDateTime
}

// ── 엔드포인트 ──

/** PNT-01 이중 지갑 조회 */
export async function getMyWallets(): Promise<MyWalletsResponse> {
  if (isMockApi()) {
    await mockDelay()
    return { tradeWallet: mockWalletBalance('TRADE'), bettingWallet: mockWalletBalance('BETTING') }
  }
  const { data } = await http.get<MyWalletsResponse>(WALLETS_PATH.wallets)
  return data
}

/** PNT-02 원장 조회 — `createdAt DESC, ledgerId DESC`. 기본 20건, 최대 100건 */
export async function getPointLedgers(
  query: PointLedgerQuery = {},
): Promise<CursorPage<PointLedgerEntry>> {
  if (isMockApi()) {
    await mockDelay()
    const all = mockLedgerEntries().filter(
      (entry) =>
        (query.walletType === undefined || entry.walletType === query.walletType) &&
        (query.transactionType === undefined || entry.transactionType === query.transactionType),
    )
    return mockCursorPage(all, query, 20)
  }
  const { data } = await http.get<CursorPage<PointLedgerEntry>>(WALLETS_PATH.ledgers, {
    params: query,
  })
  return data
}

/**
 * PNT-01 거래 포인트 충전 (P0 원클릭 — 실결제 없음).
 * @param idempotencyKey 재시도 시 같은 키를 넘긴다. 중복이면 409 `DUPLICATE_REQUEST`
 */
export async function chargeTradePoint(
  amount: number,
  idempotencyKey?: string,
): Promise<TradeChargeResponse> {
  if (isMockApi()) {
    await mockDelay(300)
    const trade = mockWalletBalance('TRADE')
    const balance = trade.balance + amount
    return {
      walletType: 'TRADE',
      chargedAmount: amount,
      balance,
      heldAmount: trade.heldAmount,
      availableAmount: balance - trade.heldAmount,
      ledgerId: Date.now() % 100_000,
      chargedAt: new Date().toISOString(),
    }
  }
  const { data } = await http.post<TradeChargeResponse>(
    WALLETS_PATH.charge,
    { amount },
    idempotent(idempotencyKey),
  )
  return data
}

/**
 * PNT-01 거래 포인트 환불(= 화면상 "출금").
 * 홀드 금액은 대상이 아니라 `amount <= availableAmount`여야 한다.
 * ⚠️ 명세에는 **출금 계좌 개념이 없다** — 와이어프레임 `withdraw` 화면의 계좌 등록·변경과 어긋난다.
 */
export async function refundTradePoint(
  amount: number,
  idempotencyKey?: string,
): Promise<TradeRefundResponse> {
  if (isMockApi()) {
    await mockDelay(300)
    const trade = mockWalletBalance('TRADE')
    const balance = Math.max(trade.heldAmount, trade.balance - amount)
    return {
      walletType: 'TRADE',
      refundedAmount: amount,
      balance,
      heldAmount: trade.heldAmount,
      availableAmount: balance - trade.heldAmount,
      ledgerId: Date.now() % 100_000,
      refundedAt: new Date().toISOString(),
    }
  }
  const { data } = await http.post<TradeRefundResponse>(
    WALLETS_PATH.refunds,
    { amount },
    idempotent(idempotencyKey),
  )
  return data
}

// ── 목 ──
//
// 목 원장(`src/mocks/wallet.ts`)은 명세 응답과 **필드가 1:1**이라 형태 변환이 없다.
// (한때 단일 `amount` 모양으로 옮기는 어댑터가 있었는데, 2026-07-27 개정이 2델타로
//  돌아오면서 그 변환이 반대 방향이 돼 걷어냈다 — S15P11A704-387.)
// 남는 차이는 `createdAt`뿐이다: 목은 상대 시각을 만들기 위해 epoch ms를 쓰고 서버는 ISO 8601이다.

function mockWalletBalance(walletType: WalletType): WalletBalance {
  const wallet = mockWallets.find((w) => w.walletType === walletType)
  const availableAmount = wallet?.availableBalance ?? 0
  const heldAmount = wallet?.heldBalance ?? 0
  return { balance: availableAmount + heldAmount, heldAmount, availableAmount }
}

/** 두 지갑 원장을 합쳐 `createdAt DESC, ledgerId DESC`로 정렬한다 (명세 조회 순서) */
function mockLedgerEntries(): PointLedgerEntry[] {
  return [...mockTradeLedger, ...mockBettingLedger]
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    .map<PointLedgerEntry>(({ id, createdAt, ...rest }) => ({
      ...rest,
      ledgerId: id,
      createdAt: toIsoDateTime(createdAt),
    }))
}
