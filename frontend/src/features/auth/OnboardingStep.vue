<script setup lang="ts">
// MEM 프로필 만들기 단계 (온보딩 2/2)
// `member` 테이블에는 nickname / role / status / 타임스탬프뿐이다 —
// 이메일·프로필 이미지·실명 컬럼이 없으므로 그런 입력을 만들지 않는다 (docs/04 §3.6).
// nickname은 VARCHAR(30) UNIQUE nullable → 길이 30 제한 + 중복(409) 처리가 필요하다.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { NICKNAME_MAX_LENGTH } from '@/stores/auth'
import { checkNicknameAvailability, type NicknameUnavailableReason } from '@/shared/api/members'

const props = defineProps<{
  /** 스토어가 돌려준 제출 실패 사유 (닉네임 중복 등) */
  error?: string | null
  pending?: boolean
}>()

const emit = defineEmits<{ submit: [nickname: string]; back: [] }>()

const nickname = ref('')

// 이모지·서로게이트 페어를 1자로 세기 위해 스프레드로 센다
const length = computed(() => [...nickname.value.trim()].length)
const valid = computed(() => length.value > 0 && length.value <= NICKNAME_MAX_LENGTH)

/**
 * 제출 실패 문구는 **실패한 그 값에 묶어 둔다.** 스토어의 `onboardingError`는 다음 제출까지
 * 남아 있어서, 그냥 띄우면 사용자가 다른 닉네임을 입력하는 동안에도 옛 오류가 계속 붙어 있다.
 */
const erroredNickname = ref<string | null>(null)
watch(
  () => props.error,
  (message) => {
    erroredNickname.value = message ? nickname.value.trim() : null
  },
)
const submitError = computed(() =>
  props.error && erroredNickname.value === nickname.value.trim() ? props.error : null,
)

// ── MEM-02 닉네임 사전 중복 확인 (S15P11A704-432) ──
// 저장 API는 형식 오류와 금칙어를 `INVALID_NICKNAME` 하나로 뭉쳐 보낸다.
// 이 API의 `reason`만 셋을 갈라 주므로, 입력 중에 정확한 사유를 보여줄 수 있는 건 여기뿐이다.
// 어디까지나 편의 기능이라(§개요) 실패해도 제출을 막지 않는다 — 최종 판정은 저장 API가 한다.

const AVAILABILITY_MESSAGE: Record<NicknameUnavailableReason, string> = {
  ALREADY_EXISTS: '이미 사용 중인 닉네임이에요',
  PROHIBITED_WORD: '사용할 수 없는 단어가 들어 있어요',
  INVALID_FORMAT: '한글·영문·숫자만 쓸 수 있어요',
}

const CHECK_DEBOUNCE_MS = 400

type Availability =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available' }
  | { state: 'unavailable'; reason: NicknameUnavailableReason }

const availability = ref<Availability>({ state: 'idle' })

let debounceTimer: ReturnType<typeof setTimeout> | null = null
/** 응답이 입력 순서대로 돌아오지 않는다 — 마지막 요청의 답만 반영한다 */
let latestRequest = 0

function cancelPendingCheck() {
  if (debounceTimer !== null) clearTimeout(debounceTimer)
  debounceTimer = null
}

watch(nickname, () => {
  cancelPendingCheck()
  // 값이 바뀐 순간 이전 판정은 무효다. 남겨 두면 방금 지운 닉네임의 결과가 그대로 보인다.
  availability.value = { state: 'idle' }
  if (!valid.value) return
  const target = nickname.value.trim()
  debounceTimer = setTimeout(() => void runCheck(target), CHECK_DEBOUNCE_MS)
})

async function runCheck(target: string) {
  const request = ++latestRequest
  availability.value = { state: 'checking' }
  try {
    const result = await checkNicknameAvailability(target)
    if (request !== latestRequest) return
    availability.value = result.available
      ? { state: 'available' }
      : { state: 'unavailable', reason: result.reason ?? 'ALREADY_EXISTS' }
  } catch {
    // 사전 확인이 죽었다고 가입을 막을 이유는 없다. 조용히 물러나고 저장 API에 맡긴다.
    if (request === latestRequest) availability.value = { state: 'idle' }
  }
}

onBeforeUnmount(cancelPendingCheck)

/** 사전 확인이 "불가"로 답한 값은 보내지 않는다 — 확인 전·확인 실패는 막지 않는다 */
const blocked = computed(() => availability.value.state === 'unavailable')

function submit() {
  if (!valid.value || blocked.value || props.pending) return
  emit('submit', nickname.value.trim())
}
</script>

<template>
  <form class="text-left" @submit.prevent="submit">
    <h1 class="text-ink text-[26px] font-bold tracking-tight">프로필 만들기</h1>
    <p class="text-dim mt-1.5 text-[13px] leading-relaxed">
      카카오 계정에는 없는 정보예요. 처음 한 번만 입력하면 됩니다.
    </p>

    <div class="mt-6">
      <label for="onboarding-nickname" class="text-dim mb-1.5 block text-xs">닉네임</label>
      <div
        class="bg-surface flex items-baseline gap-2.5 rounded-[10px] border px-3 py-2.5 transition focus-within:ring-3"
        :class="
          submitError || blocked
            ? 'border-red focus-within:ring-red/12'
            : 'border-line focus-within:border-slate focus-within:ring-slate/12'
        "
      >
        <input
          id="onboarding-nickname"
          v-model="nickname"
          type="text"
          class="text-ink placeholder:text-faint min-w-0 flex-1 bg-transparent text-base outline-none"
          :maxlength="NICKNAME_MAX_LENGTH"
          placeholder="닉네임을 입력하세요"
          autocomplete="nickname"
        />
        <span class="text-dim flex-none text-xs font-semibold tabular-nums">
          {{ length }}/{{ NICKNAME_MAX_LENGTH }}
        </span>
      </div>
      <!-- 제출 실패가 최우선이다 — 사전 확인이 통과시킨 값도 저장에서 409가 날 수 있다 -->
      <p v-if="submitError" class="text-red mt-1.5 text-[11.5px]" role="status">
        {{ submitError }}
      </p>
      <p
        v-else-if="availability.state === 'unavailable'"
        class="text-red mt-1.5 text-[11.5px]"
        role="status"
      >
        {{ AVAILABILITY_MESSAGE[availability.reason] }}
      </p>
      <p
        v-else-if="availability.state === 'available'"
        class="text-success mt-1.5 text-[11.5px]"
        role="status"
      >
        사용할 수 있는 닉네임이에요
      </p>
      <p
        v-else-if="availability.state === 'checking'"
        class="text-faint mt-1.5 text-[11.5px]"
        role="status"
      >
        확인 중…
      </p>
      <p class="text-faint mt-1.5 text-[11.5px] leading-relaxed">
        입찰·채팅에 표시돼요. 낙찰 결과에서는 다른 참여자에게 마스킹됩니다. 이미 쓰고 있는 닉네임은
        고를 수 없어요.
      </p>
    </div>

    <div class="mt-5.5 flex gap-2.5">
      <button
        type="button"
        class="border-line text-dim hover:bg-cream bg-surface min-h-12 flex-none rounded-xl border px-5 text-sm font-semibold transition"
        @click="emit('back')"
      >
        이전
      </button>
      <button
        type="submit"
        class="bg-terra text-on-dark hover:bg-terra-d min-h-12 flex-1 rounded-xl text-[15px] font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
        :disabled="!valid || blocked || pending"
      >
        {{ pending ? '저장 중…' : 'BidLive 시작하기' }}
      </button>
    </div>
  </form>
</template>
