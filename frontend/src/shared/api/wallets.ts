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
//  2. 원장이 **한 엔드포인트로 통합**돼 있다.
//
// 🚨 **아래 `PointLedgerEntry`는 개정 전(2026-07-25) 명세 모양이다 — 현행과 다르다 (S15P11A704-387).**
//    2026-07-27 개정에서 원장 응답이 재설계됐다:
//      `amount`(부호 없는 단일값)      → `availableChange` / `heldChange` (부호 있는 2델타)
//      `balanceAfter`/`heldAmountAfter` → `availableBalanceAfter` / `heldBalanceAfter`
//      (신설) `description`             — **서버가 생성한다.** 프론트가 enum을 조합해 만들지 않는다
//      `referenceType`                  → 7값 확정 (`BID` `AUCTION` `DEAL` `PREDICTION` `PAYMENT` `REWARD` `ADMIN`)
//    BE가 개정 응답을 내보내면 **이 타입으로 읽는 원장 행이 전부 undefined가 된다.**
//    `docs/04`는 S15P11A704-319를 닫힘으로 적었는데 그건 **명세가 해결됐다는 뜻**이고
//    FE 반영은 아직이다 — 원인을 딴 데서 찾지 않도록 여기 남긴다.
//
// 🚨 **정산 계좌 API도 아직 없다 (S15P11A704-387).**
//    `GET`·`PUT /api/v1/members/me/settlement-account`가 신설됐지만 이 파일에 배선이 없어
//    출금 화면의 계좌 등록·변경이 여전히 뜬 상태다.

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

export interface PointLedgerEntry {
  ledgerId: Id
  walletType: WalletType
  transactionType: PointTransactionType
  /** 부호 없는 금액. 증감 방향은 `transactionType`이 결정한다 */
  amount: number
  /** 이 행 시점의 총 보유액 */
  balanceAfter: number
  heldAmountAfter: number
  /** 발생 원인 종류 (예: `BID`). 없으면 null */
  referenceType: string | null
  /** 발생 원인 식별자 — 방·거래·충전 상세로 딥링크할 수 있다 */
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

// ── 목 어댑터 ──
//
// `src/mocks/wallet.ts`는 구 스키마 가정(available/held 두 델타)으로 만들어져 있어
// 여기서 명세 모양(단일 amount + balanceAfter/heldAmountAfter)으로 변환한다.

function mockWalletBalance(walletType: WalletType): WalletBalance {
  const wallet = mockWallets.find((w) => w.walletType === walletType)
  const availableAmount = wallet?.availableBalance ?? 0
  const heldAmount = wallet?.heldBalance ?? 0
  return { balance: availableAmount + heldAmount, heldAmount, availableAmount }
}

/** 목 원장 행의 `transactionType`(구 FE 임의값)을 명세 8종으로 옮긴다 */
const MOCK_TRANSACTION_TYPE: Record<string, PointTransactionType> = {
  CHARGE: 'CHARGE',
  WITHDRAW: 'REFUND',
  BID_HOLD: 'HOLD',
  BID_HOLD_RELEASE: 'RELEASE',
  BID_HOLD_PARTIAL_RELEASE: 'RELEASE',
  DEAL_PAYMENT: 'SETTLEMENT',
  DEAL_SETTLEMENT: 'SETTLEMENT',
  SIGNUP_REWARD: 'GRANT',
  ATTENDANCE_REWARD: 'GRANT',
  WATCH_REWARD: 'GRANT',
  PREDICTION_HOLD: 'BET',
  PREDICTION_PAYOUT: 'PAYOUT',
  PREDICTION_LOSS: 'SETTLEMENT',
}

function mockLedgerEntries(): PointLedgerEntry[] {
  return [...mockTradeLedger, ...mockBettingLedger]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map<PointLedgerEntry>((entry) => {
      const amount = Math.abs(entry.availableDelta !== 0 ? entry.availableDelta : entry.heldDelta)
      return {
        ledgerId: entry.id,
        walletType: entry.walletType,
        transactionType: MOCK_TRANSACTION_TYPE[entry.transactionType] ?? 'SETTLEMENT',
        amount,
        balanceAfter: entry.availableBalanceAfter + entry.heldBalanceAfter,
        heldAmountAfter: entry.heldBalanceAfter,
        referenceType: null,
        referenceId: null,
        createdAt: toIsoDateTime(entry.createdAt),
      }
    })
}
