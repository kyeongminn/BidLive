<script setup lang="ts">
// 시연 전용 스위치 — 제품 UI가 아니다 (와이어프레임 login·signup의 demorow).
// 실제로는 서버가 카카오 계정 식별자로 신규/기존을 판별한다.
// TODO(S15P11A704-506): 목 로그인이 토큰 없는 세션을 만들어 더 이상 쓸 수 없다 — 호출부와 함께 삭제 예정.
const newMember = defineModel<boolean>({ required: true })

const OPTIONS = [
  { value: true, label: '첫 로그인' },
  { value: false, label: '기존 회원' },
]
</script>

<template>
  <div
    class="border-line mt-6.5 flex items-center justify-center gap-2.5 border-t border-dashed pt-4.5"
  >
    <span class="text-faint text-[11px] font-semibold tracking-widest">시연</span>
    <div class="bg-line inline-flex gap-1 rounded-xl p-1">
      <button
        v-for="opt in OPTIONS"
        :key="String(opt.value)"
        type="button"
        class="rounded-lg px-3.5 py-1.5 text-xs transition"
        :class="
          newMember === opt.value
            ? 'text-ink bg-surface font-semibold shadow-sm'
            : 'text-dim hover:text-ink'
        "
        @click="newMember = opt.value"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>
