<script setup lang="ts">
// LIVE·ROOM·BID-03·CHAT-06 판매자 콘솔 (FE1, 송출 프리뷰만 FE2) — data-screen="console".
// 대기(시작 전)와 라이브(진행 중)를 한 라우트가 겸한다. 종료는 결과(/result)·유찰(/nosale)이 받는다.
//
// 지표·타이머의 단일 소스는 `live` 스토어(FE2 소유)다 — 읽기만 하고 쓰지 않는다.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getAuctionRoom, type AuctionRoomDetail } from '@/shared/api/rooms'
import { isMockApi } from '@/shared/api/mock'
import { toApiError } from '@/shared/api/errors'
import { useLiveStore } from '@/stores/live'

const route = useRoute()
const live = useLiveStore()

const auctionId = computed(() => Number(route.params.id))
const room = ref<AuctionRoomDetail | null>(null)
const loadError = ref<string | null>(null)

// 목 모드 시연 토글 (와이어프레임 demorow). 실 모드에서는 노출하지 않는다 —
// 진행 상태는 서버 판정이라 클라이언트가 고르는 값이 아니다.
const demoState = ref<'wait' | 'live' | null>(null)

const displayState = computed<'wait' | 'live'>(() => {
  if (isMockApi() && demoState.value !== null) return demoState.value
  return live.auctionStatus === 'LIVE' ? 'live' : 'wait'
})

const roomTitle = computed(() => room.value?.title ?? '')

onMounted(async () => {
  try {
    room.value = await getAuctionRoom(auctionId.value)
  } catch (error) {
    loadError.value = toApiError(error).message
  }
  await live.connect(auctionId.value)
})

onUnmounted(() => {
  void live.disconnect()
})
</script>

<template>
  <main class="bg-cream min-h-screen px-6 py-8">
    <div class="mx-auto w-full max-w-[1180px]">
      <h1 class="text-ink mb-4.5 text-[28px] font-bold tracking-tight">진행 콘솔</h1>

      <p v-if="loadError" class="text-red mb-4 text-[13px]" role="alert">{{ loadError }}</p>

      <div class="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section class="bg-surface border-line rounded-2xl border p-5">
          <div class="flex items-center gap-2">
            <span
              v-if="displayState === 'live'"
              class="bg-terra text-on-dark inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
            >
              <span class="bg-on-dark h-1.5 w-1.5 rounded-full" aria-hidden="true" />LIVE
            </span>
            <span
              v-else
              class="bg-slate-tint text-slate-tint-text rounded-full px-2.5 py-1 text-[11px] font-semibold"
            >
              대기
            </span>
            <span class="text-ink text-base font-bold tracking-tight">{{ roomTitle }}</span>
          </div>
        </section>

        <aside class="bg-surface border-line rounded-2xl border p-4"></aside>
      </div>

      <div v-if="isMockApi()" class="mt-6 flex items-center gap-2">
        <span class="text-faint text-[11px]">시연</span>
        <button
          type="button"
          class="border-line rounded-lg border px-3 py-1.5 text-[12px] transition"
          :class="displayState === 'wait' ? 'bg-ink text-on-dark' : 'text-dim'"
          @click="demoState = 'wait'"
        >
          대기방
        </button>
        <button
          type="button"
          class="border-line rounded-lg border px-3 py-1.5 text-[12px] transition"
          :class="displayState === 'live' ? 'bg-ink text-on-dark' : 'text-dim'"
          @click="demoState = 'live'"
        >
          라이브
        </button>
      </div>
    </div>
  </main>
</template>
