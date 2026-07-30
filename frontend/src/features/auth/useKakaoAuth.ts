// MEM-01 카카오 인증 진입 — 로그인 화면과 회원가입 화면이 **똑같이** 쓰는 처리.
//
// OAuth라 두 화면의 동작이 같다: 카카오로 보내고, 돌아온 회원이 신규(닉네임 null 또는 필수 약관 미동의)면
// `/onboarding`으로, 아니면 원래 가려던 곳으로 보낸다. 신규/기존 판별은 서버가 카카오 계정 식별자로 한다.
// 화면이 둘로 갈린 뒤(슬라이스 3) 이 로직이 두 번째로 등장해서 여기로 뽑았다.

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { kakaoLoginStartUrl } from '@/shared/api/auth'
import { isMockApi } from '@/shared/api/mock'
import { useAuthStore } from '@/stores/auth'
import { rememberLoginRedirect } from './loginRedirect'

export function useKakaoAuth() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()

  /**
   * 시연 스위치 — 첫 로그인 회원과 기존 회원을 둘 다 보여주기 위한 것.
   * 실제로는 서버가 `social_account.provider_user_id`로 판별하므로 클라이언트가 고르는 값이 아니다.
   * TODO(S15P11A704-506): 목 로그인이 토큰 없는 세션을 만들어 더 이상 쓸 수 없다 — 함께 삭제 예정.
   */
  const demoNewMember = ref(true)

  /** 인증 후 돌아갈 곳 (가드가 붙여 준 redirect 쿼리). 외부 URL로 튕기지 않게 `/`로 시작하는 값만 받는다 */
  const redirectTo = computed(() => {
    const raw = route.query.redirect
    return typeof raw === 'string' && raw.startsWith('/') ? raw : '/'
  })

  const pending = computed(() => auth.authPending)

  /**
   * bfcache(뒤로가기) 복원 대응 (S15P11A704-302).
   *
   * 실 모드 `startKakao`는 `authPending=true`로 버튼을 잠근 뒤 `window.location.assign`으로 카카오로 이탈한다.
   * 카카오에서 뒤로가기를 하면 이 페이지가 **bfcache에서 통째로 복원**되는데, 이때 자바스크립트 상태가
   * 얼어붙은 그대로 되살아나(=`onMounted`는 다시 돌지 않는다) `authPending`이 `true`로 남아 버튼이
   * "카카오 인증 중…"에 영구 잠긴다. bfcache 복원(`event.persisted`)에서만 잠금을 푼다 —
   * 일반 로드는 스토어가 새로 초기화돼 이미 `false`다.
   */
  function handlePageShow(event: PageTransitionEvent) {
    if (event.persisted && auth.authPending) auth.authPending = false
  }

  onMounted(() => {
    window.addEventListener('pageshow', handlePageShow)
    // 목 로그인이 "기존 회원" 동의 이력을 만들려면 약관 목록이 먼저 필요하다 — **목 전용** 준비다.
    // 실 모드에서 부르면 토큰 없이 `GET /terms`를 쳐서 401만 받는다(응답의 `agreed`가 회원별 값이라 당연하다).
    if (isMockApi()) void auth.loadTerms()
  })

  onUnmounted(() => {
    window.removeEventListener('pageshow', handlePageShow)
  })

  async function startKakao() {
    if (auth.authPending) return

    if (!isMockApi()) {
      auth.authPending = true
      // 문서를 통째로 떠나므로 라우터 상태가 남지 않는다. 돌아올 때 쓸 목적지를 세션에 맡긴다 —
      // 콜백 URL은 서버가 만들고 `code`만 실려 있어서 쿼리로는 못 넘긴다 (S15P11A704-389).
      rememberLoginRedirect(redirectTo.value)
      window.location.assign(kakaoLoginStartUrl())
      return
    }

    await auth.loginWithKakao(demoNewMember.value)
    if (auth.needsOnboarding) {
      await router.replace({ path: '/onboarding', query: { redirect: redirectTo.value } })
    } else {
      await router.replace(redirectTo.value)
    }
  }

  return { demoNewMember, redirectTo, pending, startKakao }
}
