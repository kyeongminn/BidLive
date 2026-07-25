// MEM-02 회원 프로필 API (S15P11A704-59)
//
// 명세 근거
// - 프로필 조회:     GET   /api/v1/members/me
// - 내 프로필 수정:  PATCH /api/v1/members/me                       (온보딩 최초 닉네임 설정도 이 API)
// - 닉네임 중복 확인: GET  /api/v1/members/nickname-availability
//
// 명세의 "API 범위 분리" 표: 지갑·거래 목록은 프로필 응답에 넣지 않는다 —
// 갱신 주기와 크기가 달라 프론트가 병렬로 호출한다. (지갑은 `wallets.ts`)
//
// 약관 API는 **있다** (2026-07-23 명세 갱신에서 신설, 둘 다 확정):
// - 약관 조회: GET  /api/v1/terms?purpose=ONBOARDING          (`required`·`agreed` 포함, 온보딩 미완료자도 호출 가능)
// - 약관 동의: POST /api/v1/members/me/terms-agreements       (응답에 `onboardingCompleted`)
//   아직 모듈이 없어 `stores/auth.ts`가 목을 직접 쓴다 — 신설은 S15P11A704-316.
//
// ⚠️ 이 응답에는 `status`·`role`·`withdrawnAt`이 없다. `stores/auth.ts`의 `isSuspended`·`isWithdrawn`이
//    그 값으로 입찰·베팅·채팅을 잠그는데 받을 데가 없어서 판정이 "항상 통과"가 된다 — S15P11A704-317.

import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'
import type { Id, IsoDateTime } from '@/shared/api/types'

export const MEMBERS_PATH = {
  me: '/members/me',
  nicknameAvailability: '/members/nickname-availability',
} as const

/** `member.nickname` VARCHAR(30) UNIQUE — 서버가 길이·금칙어를 최종 검증한다 */
export const NICKNAME_MAX_LENGTH = 30

/** 마이페이지 상단 활동 요약 */
export interface MemberActivitySummary {
  /** 판매자로서 거래 완료(COMPLETED)된 건수 */
  salesCount: number
  /** 구매자로서 거래 완료(COMPLETED)된 건수 */
  purchaseCount: number
  /** 정산이 완료된 예측 참여 건수 (전액 환불된 유찰 건은 제외) */
  predictionParticipationCount: number
  /** 오차율 5% 이내로 적중한 건수 */
  predictionHitCount: number
  /** 적중률(%) — 이미 100을 곱한 값이다. 소수 둘째 자리까지, 참여 0건이면 0.0 */
  predictionHitRate: number
}

export interface MyProfileResponse {
  memberId: Id
  /** 마이페이지 진입 시점에는 온보딩이 끝나 있으므로 명세상 필수 값이다 */
  nickname: string
  activitySummary: MemberActivitySummary
}

export interface UpdateMyProfileRequest {
  nickname?: string
}

export interface UpdateMyProfileResponse {
  memberId: Id
  nickname: string
  /** 저장 후 서버가 다시 계산한 온보딩 필요 여부 */
  onboardingRequired: boolean
  updatedAt: IsoDateTime
}

/** 닉네임 사용 불가 사유 (명세 명시 3종) */
export type NicknameUnavailableReason = 'ALREADY_EXISTS' | 'INVALID_FORMAT' | 'PROHIBITED_WORD'

export interface NicknameAvailabilityResponse {
  nickname: string
  available: boolean
  reason: NicknameUnavailableReason | null
}

/** MEM-02 마이페이지 프로필 요약 */
export async function getMyProfile(): Promise<MyProfileResponse> {
  if (isMockApi()) {
    await mockDelay()
    return {
      memberId: 25,
      nickname: '준호',
      activitySummary: {
        salesCount: 3,
        purchaseCount: 7,
        predictionParticipationCount: 13,
        predictionHitCount: 8,
        predictionHitRate: 61.54,
      },
    }
  }
  const { data } = await http.get<MyProfileResponse>(MEMBERS_PATH.me)
  return data
}

/**
 * MEM-02 프로필 수정. 온보딩 최초 닉네임 설정도 같은 API를 쓴다.
 * 중복 닉네임은 409 `NICKNAME_ALREADY_EXISTS`로 온다 — 사전 확인을 했더라도 여기서 다시 걸릴 수 있다.
 */
export async function updateMyProfile(
  request: UpdateMyProfileRequest,
): Promise<UpdateMyProfileResponse> {
  if (isMockApi()) {
    await mockDelay()
    return {
      memberId: 25,
      nickname: request.nickname ?? '준호',
      onboardingRequired: false,
      updatedAt: new Date().toISOString(),
    }
  }
  const { data } = await http.patch<UpdateMyProfileResponse>(MEMBERS_PATH.me, request)
  return data
}

/**
 * MEM-02 닉네임 사전 중복 확인.
 * 명세 주의: 이건 **편의용 사전 확인**이고 최종 판정은 저장 API의 DB UNIQUE 제약이 한다.
 */
export async function checkNicknameAvailability(
  nickname: string,
): Promise<NicknameAvailabilityResponse> {
  if (isMockApi()) {
    await mockDelay(200)
    const taken = nickname.trim() === '준호'
    return {
      nickname,
      available: !taken,
      reason: taken ? 'ALREADY_EXISTS' : null,
    }
  }
  const { data } = await http.get<NicknameAvailabilityResponse>(MEMBERS_PATH.nicknameAvailability, {
    params: { nickname },
  })
  return data
}
