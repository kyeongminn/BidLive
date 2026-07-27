<script setup lang="ts">
// ROOM-04 방 수정 (S15P11A704-324).
//
// 개설은 1→2단계 마법사지만 수정은 **단일 폼**이다 — PATCH가 부분 수정이라 한 필드만 고치는 게 기본이고,
// EMPTY_UPDATE_REQUEST를 피하려면 변경분 유무를 한 화면에서 보여줘야 한다 (spec 참조).
// RoomCreateStep1·Step2는 defineModel 기반 순수 폼 섹션이라 **수정 없이** 재사용한다.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAuctionRoom, type AuctionRoomDetail } from '@/shared/api/rooms'
import { toApiError } from '@/shared/api/errors'
import { mockCategories } from '@/mocks/categories'
import type { ConditionStatus, ProductImageDraft, StartType } from '@/stores/room'
import RoomCreateStep1 from './RoomCreateStep1.vue'
import RoomCreateStep2 from './RoomCreateStep2.vue'

const route = useRoute()
const router = useRouter()
const auctionId = computed(() => Number(route.params.id))
const consolePath = computed(() => `/rooms/${auctionId.value}/console`)

const loading = ref(true)
const loadError = ref('')

// ── 폼 상태 (Step1·Step2가 v-model로 잡는다) ──
const title = ref('')
const description = ref('')
const categoryCode = ref('')
const conditionStatus = ref<ConditionStatus | ''>('')
const images = ref<ProductImageDraft[]>([])
const reservePrice = ref<number | null>(null)
const durationMinutes = ref<number | null>(null)
const startType = ref<StartType>('IMMEDIATE')
const scheduledDate = ref('')
const scheduledTime = ref('')

/** 프리필 직후 스냅샷 — Task 4의 변경분 비교 기준 */
const initial = ref<{
  title: string
  description: string
  imageUrl: string
  reservePrice: number
  durationMinutes: number
  startType: StartType
  scheduledAt: string | null
} | null>(null)

const pad2 = (n: number) => String(n).padStart(2, '0')

function fill(detail: AuctionRoomDetail) {
  title.value = detail.product.title
  description.value = detail.product.description
  // 상세 조회가 category를 주지 않는다 — 비워두고 "고르면 변경"으로 안내한다 (spec)
  categoryCode.value = ''
  // conditionStatus는 수정 API 페이로드에 없는 필드라 항상 비운다
  conditionStatus.value = ''
  images.value = detail.product.imageUrl
    ? [{ id: 'current', imageUrl: detail.product.imageUrl, sortOrder: 1, isThumbnail: true }]
    : []
  reservePrice.value = detail.reservePrice
  durationMinutes.value = detail.durationMinutes
  // startType은 응답에 없다. ck_auction_room_schedule(IMMEDIATE면 scheduledAt이 반드시 null)로 추론한다
  startType.value = detail.scheduledAt === null ? 'IMMEDIATE' : 'SCHEDULED'
  if (detail.scheduledAt) {
    const d = new Date(detail.scheduledAt)
    scheduledDate.value = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
    scheduledTime.value = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  }
  initial.value = {
    title: detail.product.title,
    description: detail.product.description,
    imageUrl: detail.product.imageUrl,
    reservePrice: detail.reservePrice,
    durationMinutes: detail.durationMinutes,
    startType: startType.value,
    scheduledAt: detail.scheduledAt,
  }
}

/** 마운트가 끝나기 전에 화면을 떠났는지. 그 경우 뒤늦게 도착한 응답으로 상태를 쓰지 않는다
 * (ConsoleView.vue의 `cancelled` 플래그와 같은 패턴 — 커밋 b8d1f56 참조) */
let cancelled = false

onMounted(async () => {
  try {
    const detail = await getAuctionRoom(auctionId.value)
    if (cancelled) return
    if (detail.status !== 'WAITING') {
      // 서버도 AUCTION_UPDATE_NOT_ALLOWED로 막지만 화면이 먼저 거른다
      await router.replace(consolePath.value)
      return
    }
    fill(detail)
  } catch (caught) {
    if (!cancelled) loadError.value = toApiError(caught).message
  } finally {
    if (!cancelled) loading.value = false
  }
})

onUnmounted(() => {
  cancelled = true
})

function cancel() {
  void router.push(consolePath.value)
}
</script>

<template>
  <div class="bg-cream min-h-dvh">
    <div class="mx-auto w-full max-w-[1000px] px-5 py-8">
      <h1 class="text-ink text-[30px] font-bold tracking-[-0.028em]">경매 방 수정</h1>
      <p class="text-dim mt-2 text-[13.5px]">시작 전에만 고칠 수 있어요 · 바꾼 항목만 저장돼요</p>

      <p v-if="loading" class="text-dim mt-8 text-sm">불러오는 중…</p>
      <p v-else-if="loadError" class="text-red mt-8 text-sm" role="alert">{{ loadError }}</p>

      <div v-else class="mt-6 flex flex-col gap-5">
        <RoomCreateStep1
          v-model:title="title"
          v-model:description="description"
          v-model:category-code="categoryCode"
          v-model:condition-status="conditionStatus"
          v-model:images="images"
          :categories="mockCategories"
          :errors="{}"
        />
        <p class="text-faint text-[11.5px]">
          카테고리는 고르면 변경돼요 · 비워두면 지금 카테고리가 그대로 유지돼요
        </p>

        <RoomCreateStep2
          v-model:reserve-price="reservePrice"
          v-model:duration-minutes="durationMinutes"
          v-model:start-type="startType"
          v-model:scheduled-date="scheduledDate"
          v-model:scheduled-time="scheduledTime"
          :errors="{}"
        />

        <div class="flex items-center gap-2.5">
          <button
            type="button"
            class="border-line text-dim rounded-xl border px-5 py-3 text-[13.5px] font-semibold transition"
            @click="cancel"
          >
            취소
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
