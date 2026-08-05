<script setup lang="ts">
import type { CatchUpSummary } from '@/shared/api/rooms'

defineProps<{
  summary: CatchUpSummary
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <section
    class="border-line bg-surface relative rounded-lg border px-3.5 py-3 shadow-sm"
    aria-label="지금까지의 방송 요약"
  >
    <div class="flex items-start gap-2 pr-6">
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2 class="text-ink text-[13px] font-bold">지금까지의 방송</h2>
          <span
            v-if="summary.sourceType === 'STT_AND_ROOM_EVENT'"
            class="bg-line/60 text-dim rounded px-1.5 py-0.5 text-[10px] font-semibold"
          >
            AI 요약
          </span>
        </div>
        <p class="text-dim mt-1 text-[11px] tabular-nums">
          입찰 {{ summary.bidSummary.bidCount.toLocaleString() }}건 · 참여
          {{ summary.bidSummary.participantCount.toLocaleString() }}명
          <template v-if="summary.extensionSummary.extensionCount > 0">
            · {{ summary.extensionSummary.extendedMinutes }}분 연장
          </template>
        </p>
      </div>
      <button
        type="button"
        class="text-faint hover:text-ink absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full transition-colors motion-reduce:transition-none"
        aria-label="방송 요약 닫기"
        title="방송 요약 닫기"
        @click="emit('close')"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>

    <ul v-if="summary.sellerMentions.length > 0" class="text-ink mt-2.5 space-y-1.5 text-[12px]">
      <li
        v-for="(mention, index) in summary.sellerMentions"
        :key="`${index}-${mention}`"
        class="flex gap-2"
      >
        <span class="bg-terra mt-[6px] h-1 w-1 flex-none rounded-full" aria-hidden="true" />
        <span class="min-w-0 leading-[1.45]">{{ mention }}</span>
      </li>
    </ul>
  </section>
</template>
