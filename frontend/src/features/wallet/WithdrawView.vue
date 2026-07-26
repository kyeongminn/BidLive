<script setup lang="ts">
// PNT 거래 포인트 출금 (FE1) — data-screen="withdraw".
// `available_balance >= 0` 제약 + 보류분은 정산 전까지 출금 불가 → 사용 가능 잔액이 출금 상한이다.
//
// 슬라이스 6에서 `WithdrawModal.vue`를 이 라우트 화면으로 옮겼다(충전과 같은 이유 — 와이어프레임이 전체 화면).
//
// ⚠️ **서버 대응이 없는 화면이다.** 명세 전체에 계좌 개념이 없고(등록·변경·조회 API 부재),
//    「거래 포인트 환불」(`POST /members/me/wallets/trade/refunds`, 확정)은 비고가
//    "실제 현금 환불이 아닌 프로젝트 내 포인트 차감"이라 이 화면의 출금과 같은 것인지 미확정이다.
//    확인 요청은 S15P11A704-319. 그래서 계좌는 화면 로컬 상태로만 다룬다.
import { computed, onMounted, ref } from 'vue'
import { formatAmount, formatPoint } from '@/shared/lib/point'
import { commafyInput, parseAmount } from '@/shared/lib/amountInput'
import { useWalletStore } from '@/stores/wallet'
import { useReturnTo } from './useReturnTo'

const wallet = useWalletStore()
// 완료·취소하면 진입 직전 경로로 (충전 화면과 공유하는 처리)
const { goBack, scheduleReturn } = useReturnTo('/wallet/ledger')

const PRESETS = [
  { amount: 10_000, label: '1만' },
  { amount: 50_000, label: '5만' },
  { amount: 100_000, label: '10만' },
]

/** 와이어프레임 은행 목록 6종. 서버 코드 체계가 없어 표시 문자열 그대로 쓴다 */
const BANKS = ['국민은행', '신한은행', '우리은행', '하나은행', '카카오뱅크', '토스뱅크']

const rawAmount = ref('50,000')
const submitting = ref(false)
const doneMessage = ref('')
/** 제출이 거절된 사유. 지금은 스토어 검증뿐이지만 실 API가 붙으면 서버 응답이 여기로 온다 */
const submitError = ref('')

// 등록 계좌 — 서버에 저장할 곳이 없어 화면이 들고 있는다 (S15P11A704-319)
const account = ref({ bank: '국민은행', number: '123456-78-901234', holder: '준호' })
const editingAccount = ref(false)
const draftBank = ref(account.value.bank)
const draftNumber = ref('')

const available = computed(() => wallet.tradeWallet.availableBalance)
const held = computed(() => wallet.tradeWallet.heldBalance)
const amount = computed(() => parseAmount(rawAmount.value))

const accountText = computed(
  () => `${account.value.bank} ${account.value.number} · ${account.value.holder}`,
)

/** 입력 단계 검증 — 최종 판정은 서버가 한다 */
const inputError = computed(() => {
  if (amount.value <= 0) return ''
  if (amount.value > available.value) return '사용 가능 잔액을 넘을 수 없어요'
  return ''
})

/** 화면에 띄울 오류 한 줄. 입력이 이미 틀렸으면 그쪽을 먼저 보여준다 */
const error = computed(() => inputError.value || submitError.value)

// 충전 화면과 같은 이유로 직접 부른다. 이미 불러왔으면 부르지 않는다 —
// 실 API 전환 시 이 가드는 반대로 해가 된다 — 제거는 S15P11A704-333.
onMounted(() => {
  if (!wallet.loaded) wallet.loadWallet()
})

function onInput(event: Event) {
  // 콤마를 다시 찍으면서 커서를 유지한다 (입찰·예측 dock과 같은 처리)
  const value = commafyInput(event.target as HTMLInputElement)
  rawAmount.value = value > 0 ? formatAmount(value) : ''
  submitError.value = ''
}

function pickPreset(value: number) {
  rawAmount.value = formatAmount(value)
  // 금액이 바뀌면 이전 거절 사유는 더 이상 이 입력에 대한 것이 아니다 (onInput과 같은 처리)
  submitError.value = ''
}

function startEditAccount() {
  draftBank.value = account.value.bank
  draftNumber.value = ''
  editingAccount.value = true
}

function saveAccount() {
  const digits = draftNumber.value.replace(/[^\d]/g, '')
  if (digits.length === 0) return
  account.value = { ...account.value, bank: draftBank.value, number: digits }
  editingAccount.value = false
}

function submit() {
  if (amount.value <= 0 || inputError.value || submitting.value) return
  submitError.value = ''
  // 실패 사유를 버리지 않는다 — 실 API(319)가 붙으면 서버 검증·잔액 경합이 전부 이 분기로 온다
  const failure = wallet.withdrawTradePoint(amount.value)
  if (failure) {
    submitError.value = failure
    doneMessage.value = ''
    return
  }
  submitting.value = true
  wallet.setActiveWalletType('TRADE')
  doneMessage.value = `${formatPoint(amount.value)} 출금 신청 완료 · 테스트 송금`
  scheduleReturn(900)
}
</script>

<template>
  <main class="bg-cream min-h-screen px-5 py-10">
    <div class="mx-auto w-full max-w-130">
      <h1 class="text-ink text-[28px] font-bold tracking-tight">거래 포인트 출금</h1>
      <p class="text-dim mt-1.5 text-[13px]">
        등록된 계좌로 보내요. 보류 중인 포인트는 정산 전까지 출금할 수 없어요.
      </p>

      <!-- 출금 가능 금액 = 사용 가능 잔액 (보류는 상한에서 제외된 값이다) -->
      <div class="border-line bg-surface mt-5 rounded-2xl border p-4.5">
        <div class="flex items-center justify-between">
          <span class="text-dim text-[12.5px]">출금 가능 금액</span>
          <span class="text-ink text-[24px] font-bold tabular-nums">{{
            formatPoint(available)
          }}</span>
        </div>
        <div class="border-line mt-2.5 flex items-center justify-between border-t pt-2.5">
          <span class="text-faint text-[12px]">보류 중 (출금 불가)</span>
          <span class="text-slate text-[13px] font-semibold tabular-nums">{{
            formatPoint(held)
          }}</span>
        </div>
      </div>

      <!-- 출금 금액 -->
      <div class="mt-6">
        <div class="text-ink text-[13px] font-semibold">출금 금액</div>
        <div class="mt-3 grid grid-cols-3 gap-2">
          <button
            v-for="preset in PRESETS"
            :key="preset.amount"
            type="button"
            class="rounded-xl border py-3.5 text-center text-[14px] font-semibold tabular-nums transition"
            :class="
              amount === preset.amount
                ? 'bg-terra-tint border-terra text-terra-tint-text'
                : 'border-line text-ink hover:bg-cream bg-surface'
            "
            @click="pickPreset(preset.amount)"
          >
            {{ preset.label }}
          </button>
        </div>
        <label
          class="bg-surface mt-2 flex items-baseline gap-2.5 rounded-xl border px-3 py-2.5 transition"
          :class="inputError ? 'border-red' : 'border-line focus-within:border-slate'"
        >
          <span class="text-dim flex-none self-center text-[11.5px]">직접 입력</span>
          <input
            :value="rawAmount"
            class="text-ink w-full min-w-0 border-0 bg-transparent text-right text-[17px] font-semibold tabular-nums outline-none"
            inputmode="numeric"
            aria-label="출금 금액"
            @input="onInput"
          />
          <span class="text-dim flex-none text-[12px] font-semibold">P</span>
        </label>
        <p v-if="error" class="text-red mt-1.5 text-[12px]" role="alert">{{ error }}</p>
      </div>

      <!-- 받을 계좌 — 조회/편집 두 상태 (와이어프레임 wdAccountView / wdAccountEdit) -->
      <div class="border-line bg-surface mt-5 rounded-2xl border px-4.5 py-4">
        <div v-if="!editingAccount" class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-faint text-[11px]">받을 계좌</div>
            <div class="text-ink mt-1 truncate text-[13.5px] tabular-nums">{{ accountText }}</div>
          </div>
          <button
            type="button"
            class="border-line text-dim hover:bg-cream flex-none rounded-full border px-3 py-1.5 text-[12px] transition"
            @click="startEditAccount"
          >
            계좌 변경
          </button>
        </div>

        <div v-else>
          <div class="text-faint text-[11px]">받을 계좌</div>
          <div class="text-ink mt-2 text-[13px] font-semibold">은행</div>
          <div class="mt-2 grid grid-cols-3 gap-2">
            <button
              v-for="bank in BANKS"
              :key="bank"
              type="button"
              class="rounded-xl border py-2.5 text-center text-[12.5px] font-medium transition"
              :class="
                draftBank === bank
                  ? 'bg-terra-tint border-terra text-terra-tint-text'
                  : 'border-line text-ink hover:bg-cream bg-surface'
              "
              @click="draftBank = bank"
            >
              {{ bank }}
            </button>
          </div>

          <label
            class="border-line focus-within:border-slate bg-surface mt-3 flex items-baseline gap-2.5 rounded-xl border px-3 py-2.5 transition"
          >
            <span class="text-dim flex-none self-center text-[11.5px]">계좌번호</span>
            <input
              v-model="draftNumber"
              class="text-ink w-full min-w-0 border-0 bg-transparent text-right text-[15px] font-semibold tabular-nums outline-none"
              inputmode="numeric"
              placeholder="- 없이 숫자만 입력"
              aria-label="계좌번호"
            />
          </label>

          <div class="mt-2.5 flex gap-2">
            <button
              type="button"
              class="border-line text-dim hover:bg-cream bg-surface flex-1 rounded-xl border py-2.5 text-[12.5px] font-medium transition"
              @click="editingAccount = false"
            >
              취소
            </button>
            <button
              type="button"
              class="bg-terra text-on-dark hover:bg-terra-d flex-1 rounded-xl py-2.5 text-[12.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
              :disabled="draftNumber.replace(/[^\d]/g, '').length === 0"
              @click="saveAccount"
            >
              저장
            </button>
          </div>
        </div>
      </div>

      <div class="border-line text-dim mt-4 rounded-xl border border-dashed px-4 py-3">
        <p class="text-[11.5px] leading-relaxed">
          영업일 기준 1~2일 내 입금돼요. 테스트 환경이라 실제 송금은 발생하지 않아요.
        </p>
      </div>

      <p v-if="doneMessage" class="text-success mt-4 text-[13px] font-semibold" role="status">
        {{ doneMessage }}
      </p>

      <div class="mt-5 flex items-center gap-2.5">
        <button
          type="button"
          class="border-line text-dim hover:bg-cream bg-surface rounded-xl border px-5 py-3 text-[14px] font-medium transition"
          @click="goBack"
        >
          취소
        </button>
        <button
          type="button"
          class="bg-terra text-on-dark hover:bg-terra-d flex-1 rounded-xl px-4 py-3 text-[15px] font-semibold tabular-nums transition disabled:cursor-not-allowed disabled:opacity-45"
          :disabled="amount <= 0 || !!inputError || submitting"
          @click="submit"
        >
          {{ amount > 0 ? `${formatPoint(amount)} 출금 신청` : '금액을 입력하세요' }}
        </button>
      </div>
    </div>
  </main>
</template>
