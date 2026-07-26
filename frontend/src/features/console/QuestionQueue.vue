<script setup lang="ts">
// CHAT-06 미답변 질문 큐. 판매자가 답변한 항목을 큐에서 지운다.
// ⚠️ 답변 상태를 서버에 남기는 API가 명세에 없다 — 지금은 화면 로컬 처리다(후속 확인).
// `<script setup>`은 export를 못 하므로 항목 타입은 인라인으로 둔다. nickname은 탈퇴 회원이면 null.
defineProps<{ items: { id: number; nickname: string | null; text: string }[] }>()

const emit = defineEmits<{ answer: [messageId: number] }>()
</script>

<template>
  <div class="mt-5">
    <div class="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold">
      <span class="text-ink">미답변 질문 큐</span>
      <span class="text-slate tabular-nums">{{ items.length }}</span>
    </div>

    <p v-if="items.length === 0" class="text-faint text-[12px]">아직 들어온 질문이 없어요.</p>

    <ul v-else class="flex flex-col gap-2">
      <li
        v-for="q in items"
        :key="q.id"
        class="bg-cream border-line flex items-start gap-3 rounded-xl border px-3.5 py-2.5"
      >
        <div class="min-w-0 flex-1">
          <div class="text-faint text-[11px]">{{ q.nickname ?? '탈퇴한 회원' }}</div>
          <p class="text-ink mt-0.5 text-[13px] leading-snug break-words">{{ q.text }}</p>
        </div>
        <button
          type="button"
          class="border-line text-dim hover:text-ink flex-none rounded-lg border px-2.5 py-1.5 text-[11.5px] transition"
          @click="emit('answer', q.id)"
        >
          답변 완료
        </button>
      </li>
    </ul>
  </div>
</template>
