import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from './auth'
import { useWalletStore } from './wallet'
import type { AuthMemberSummary } from '@/shared/api/auth'

// `establishSession`은 **로그아웃을 거치지 않은 재로그인**에서도 불린다.
// 401·refresh 실패로 세션이 끊기면 `logout()`이 불리지 않으므로(현재 `onAuthFailure` 미등록),
// 이전 회원의 상태가 남은 채로 새 세션이 얹힌다. 그때 새는 값 셋은 전부 **화면상 멀쩡해 보인다**:
//   - agreements → 남의 동의 이력으로 온보딩 게이트가 통과된다
//   - terms      → `agreed`가 회원별 값이라 남의 동의 상태를 본다
//   - 지갑       → `loaded` 가드로 재조회를 건너뛰어 남의 잔액이 보인다
// 그래서 눈으로는 못 잡고 여기서 잠근다 (MR !91 리뷰).

function member(over: Partial<AuthMemberSummary> = {}): AuthMemberSummary {
  return {
    memberId: 25,
    nickname: null,
    onboardingRequired: true,
    status: 'ACTIVE',
    role: 'USER',
    ...over,
  }
}

describe('useAuthStore.establishSession', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('이전 회원의 동의 이력을 물려받지 않는다', async () => {
    const auth = useAuthStore()
    auth.agreements = [{ termsId: 1, isAgreed: true, agreedAt: null, withdrawnAt: null }]

    await auth.establishSession(member())

    // 목 약관에 `agreed: true`인 항목이 없으므로 새로 시드된 이력도 비어 있어야 한다
    expect(auth.agreements.some((a) => a.termsId === 1)).toBe(false)
  })

  it('이전 회원의 지갑을 물려받지 않는다 — loaded가 풀려 다시 조회한다', async () => {
    const auth = useAuthStore()
    const wallet = useWalletStore()
    await wallet.loadWallet()
    expect(wallet.loaded).toBe(true)

    await auth.establishSession(member())

    expect(wallet.loaded).toBe(false)
  })

  it('새 회원 정보로 갈아 끼운다', async () => {
    const auth = useAuthStore()

    await auth.establishSession(member({ memberId: 77, nickname: '준호', status: 'SUSPENDED' }))

    expect(auth.user).toMatchObject({ id: 77, nickname: '준호', status: 'SUSPENDED' })
    expect(auth.isLoggedIn).toBe(true)
  })

  it('SUSPENDED 회원은 로그인되지만 isSuspended가 선다', async () => {
    // 명세 「OAuth 로그인 코드 교환」 §회원 상태 처리 정책: SUSPENDED는 토큰을 발급하되
    // 프론트가 제한 기능을 잠근다. 값이 안 들어오면 이 판정이 조용히 통과한다.
    const auth = useAuthStore()

    await auth.establishSession(member({ nickname: '준호', status: 'SUSPENDED' }))

    expect(auth.isSuspended).toBe(true)
  })

  it('ACTIVE 회원은 잠기지 않는다', async () => {
    const auth = useAuthStore()

    await auth.establishSession(member({ nickname: '준호', status: 'ACTIVE' }))

    expect(auth.isSuspended).toBe(false)
  })

  it('약관 목록을 이 회원 기준으로 다시 받는다', async () => {
    const auth = useAuthStore()
    auth.terms = [
      {
        termId: 999,
        code: 'STALE',
        title: '이전 회원이 보던 약관',
        content: '',
        version: 'v0',
        required: true,
        agreed: true,
      },
    ]

    await auth.establishSession(member())

    expect(auth.terms.some((t) => t.termId === 999)).toBe(false)
    expect(auth.terms.length).toBeGreaterThan(0)
  })
})
