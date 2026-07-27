<script setup lang="ts">
// ROOM-04 방 수정 (S15P11A704-324).
//
// 개설은 1→2단계 마법사지만 수정은 **단일 폼**이다 — PATCH가 부분 수정이라 한 필드만 고치는 게 기본이고,
// EMPTY_UPDATE_REQUEST를 피하려면 변경분 유무를 한 화면에서 보여줘야 한다 (spec 참조).
// RoomCreateStep1·Step2는 defineModel 기반 순수 폼 섹션이라 **수정 없이** 재사용한다.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getAuctionRoom,
  updateAuctionRoom,
  type AuctionRoomDetail,
  type UpdateAuctionRoomRequest,
} from '@/shared/api/rooms'
import { API_ERROR_CODE, hasErrorCode, toApiError } from '@/shared/api/errors'
import { uploadProductImage } from '@/shared/api/uploads'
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
    // scheduledDate·scheduledTime은 분 단위까지만 담아, 서버 원본(초 단위)을 그대로 스냅샷하면
    // 아무것도 안 바꿔도 patch의 scheduledAtDate 재구성값과 어긋나 dirty가 true로 뜬다.
    // 같은 필드에서 재구성한 값으로 스냅샷해 비교 기준의 정밀도를 맞춘다.
    scheduledAt: scheduledAtDate.value?.toISOString() ?? null,
  }
}

// ── 검증 규칙 (RoomCreateView와 동일 — 같은 필드라 규칙이 달라지면 안 된다) ──
const TITLE_MAX = 100

const scheduledAtDate = computed<Date | null>(() => {
  if (startType.value !== 'SCHEDULED') return null
  if (!scheduledDate.value || !scheduledTime.value) return null
  const parsed = new Date(`${scheduledDate.value}T${scheduledTime.value}`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
})

const step1Errors = computed(() => {
  const errors: Partial<Record<'title' | 'description' | 'categoryCode', string>> = {}
  if (!title.value.trim()) errors.title = '상품명을 입력해 주세요'
  else if (title.value.trim().length > TITLE_MAX) errors.title = `${TITLE_MAX}자 이내로 써 주세요`
  if (!description.value.trim()) errors.description = '상품 설명을 입력해 주세요'
  return errors
})

const step2Errors = computed(() => {
  const errors: Partial<Record<'reservePrice' | 'durationMinutes' | 'scheduledAt', string>> = {}
  // reserve_price > 0 — RoomCreateView.vue의 규칙·문구를 그대로 옮긴다 (같은 필드라 규칙이 달라지면 안 된다)
  if (reservePrice.value === null || Number.isNaN(reservePrice.value)) {
    errors.reservePrice = '하한가를 입력해 주세요.'
  } else if (!Number.isInteger(reservePrice.value)) {
    errors.reservePrice = '하한가는 1P 단위 정수로 입력해 주세요.'
  } else if (reservePrice.value <= 0) {
    errors.reservePrice = '하한가는 1P 이상이어야 해요.'
  }
  // duration_minutes > 0
  if (durationMinutes.value === null || Number.isNaN(durationMinutes.value)) {
    errors.durationMinutes = '진행 시간을 입력해 주세요.'
  } else if (!Number.isInteger(durationMinutes.value)) {
    errors.durationMinutes = '진행 시간은 분 단위 정수로 입력해 주세요.'
  } else if (durationMinutes.value <= 0) {
    errors.durationMinutes = '진행 시간은 1분 이상이어야 해요.'
  }
  if (startType.value === 'SCHEDULED') {
    if (!scheduledAtDate.value) errors.scheduledAt = '시작 예정 시각을 입력해 주세요'
    else if (scheduledAtDate.value.getTime() <= Date.now())
      errors.scheduledAt = '미래 시각으로 정해 주세요'
  }
  return errors
})

const attempted = ref(false)
const valid = computed(
  () => Object.keys(step1Errors.value).length === 0 && Object.keys(step2Errors.value).length === 0,
)
const shownStep1Errors = computed(() => (attempted.value ? step1Errors.value : {}))
const shownStep2Errors = computed(() => (attempted.value ? step2Errors.value : {}))

// ── 변경분 계산 ──
const thumbnailUrl = computed(
  () => images.value.find((img) => img.isThumbnail)?.imageUrl ?? images.value[0]?.imageUrl ?? '',
)

/** 바뀐 필드만 담은 PATCH 페이로드. 바뀐 게 없으면 null */
const patch = computed<UpdateAuctionRoomRequest | null>(() => {
  const base = initial.value
  if (!base) return null

  const product: NonNullable<UpdateAuctionRoomRequest['product']> = {}
  if (title.value.trim() !== base.title) product.title = title.value.trim()
  if (description.value.trim() !== base.description) product.description = description.value.trim()
  // 프리필이 항상 빈 값이므로 고르기만 하면 변경이다
  if (categoryCode.value) product.category = categoryCode.value
  // 업로드가 안 끝났거나 실패한 대표 이미지는 blob: URL로 남는다 — 그대로 보내면 서버가
  // URL 형식을 검증할 때 사진 실패가 제목·가격 등 다른 필드 저장까지 통째로 막는다(PATCH가 단일 요청).
  // blob:이면 페이로드에서 제외해 서버 값을 그대로 둔다.
  // (목 모드에서는 업로드 성공 결과도 blob:이라 imageUrl이 항상 빠진다 — 의도된 동작이다.
  //  목에서 blob URL을 서버로 보내는 건 어차피 의미가 없다.)
  if (
    thumbnailUrl.value &&
    thumbnailUrl.value !== base.imageUrl &&
    !thumbnailUrl.value.startsWith('blob:')
  )
    product.imageUrl = thumbnailUrl.value

  const auction: NonNullable<UpdateAuctionRoomRequest['auction']> = {}
  if (reservePrice.value !== null && reservePrice.value !== base.reservePrice)
    auction.reservePrice = reservePrice.value
  if (durationMinutes.value !== null && durationMinutes.value !== base.durationMinutes)
    auction.durationMinutes = durationMinutes.value
  if (startType.value !== base.startType) auction.startType = startType.value
  // SCHEDULED일 때만 시각을 비교·전송한다. IMMEDIATE로 바꾸면 서버가 scheduledAt을 제거한다
  if (startType.value === 'SCHEDULED') {
    const iso = scheduledAtDate.value?.toISOString() ?? null
    if (iso && iso !== base.scheduledAt) auction.scheduledAt = iso
  }

  const result: UpdateAuctionRoomRequest = {}
  if (Object.keys(product).length > 0) result.product = product
  if (Object.keys(auction).length > 0) result.auction = auction
  return Object.keys(result).length > 0 ? result : null
})

const dirty = computed(() => patch.value !== null)

/** 마운트가 끝나기 전에 화면을 떠났는지. 그 경우 뒤늦게 도착한 응답으로 상태를 쓰지 않는다
 * (ConsoleView.vue의 `cancelled` 플래그와 같은 패턴 — 커밋 b8d1f56 참조) */
let cancelled = false

// ── 대표 이미지 업로드 배선 ──
// RoomCreateStep1은 파일을 고르면 images에 blob URL 항목을 넣는다. 그 blob 항목을 감지해
// 업로드로 바꿔치기한다 — Step1을 고치지 않고 경계를 밖에 두는 방식이다(spec).
const imageUploading = ref(false)
const imageError = ref('')

/**
 * 이미 처리한 이미지 항목 id.
 *
 * ⚠️ 이게 없으면 **목 모드에서 무한 루프가 난다.** 목의 `uploadProductImage`는 또 다른 blob URL을
 * 돌려주므로 "blob이면 업로드한다"만으로는 종료 조건이 성립하지 않는다 —
 * 업로드 → images 변경 → watch 재발화 → 다시 blob → 업로드… 가 끝없이 돈다.
 * id 기준으로 한 번만 처리한다.
 */
const syncedImageIds = new Set<string>()

/**
 * Step1이 만든 blob 항목을 업로드 URL로 바꾼다.
 * Step1은 `URL.createObjectURL(file)`을 쓰므로 blob: 스킴으로 구별할 수 있다.
 */
async function syncPendingImages() {
  if (imageUploading.value) return
  const pending = images.value.filter(
    (img) => img.imageUrl.startsWith('blob:') && !syncedImageIds.has(img.id),
  )
  if (pending.length === 0) return

  imageUploading.value = true
  imageError.value = ''
  try {
    for (const item of pending) {
      // 처리 시도 자체를 기록한다 — 실패해도 다시 집지 않는다(재시도는 사용자가 다시 고르는 것)
      syncedImageIds.add(item.id)
      const response = await fetch(item.imageUrl)
      const blob = await response.blob()
      const file = new File([blob], 'product-image', { type: blob.type })
      const uploaded = await uploadProductImage(file)
      if (cancelled) return
      const target = images.value.find((img) => img.id === item.id)
      if (target) target.imageUrl = uploaded
    }
  } catch (caught) {
    if (!cancelled) imageError.value = `사진을 올리지 못했어요 — ${toApiError(caught).message}`
  } finally {
    if (!cancelled) imageUploading.value = false
  }
}

watch(images, () => void syncPendingImages(), { deep: true })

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

const saving = ref(false)
const saveError = ref('')

async function save() {
  attempted.value = true
  saveError.value = ''
  if (!valid.value || !dirty.value || saving.value) return

  const body = patch.value
  if (body === null) return

  saving.value = true
  try {
    await updateAuctionRoom(auctionId.value, body)
    // 저장 중 화면을 떠났으면 뒤늦은 push로 사용자를 도로 끌고 오지 않는다 (onMounted와 같은 cancelled 가드)
    if (cancelled) return
    await router.push(consolePath.value)
  } catch (caught) {
    if (cancelled) return
    const apiError = toApiError(caught)
    if (hasErrorCode(apiError, API_ERROR_CODE.AUCTION_UPDATE_NOT_ALLOWED)) {
      saveError.value = '이미 시작된 방은 수정할 수 없어요.'
    } else if (hasErrorCode(apiError, API_ERROR_CODE.NOT_AUCTION_SELLER)) {
      saveError.value = '이 방의 판매자만 수정할 수 있어요.'
    } else if (hasErrorCode(apiError, API_ERROR_CODE.EMPTY_UPDATE_REQUEST)) {
      // 화면이 막고 있어 정상 경로에서는 안 나온다 — 방어용
      saveError.value = '변경한 내용이 없어요.'
    } else {
      saveError.value = apiError.message
    }
  } finally {
    if (!cancelled) saving.value = false
  }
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
          :errors="shownStep1Errors"
        />
        <p class="text-faint text-[11.5px]">
          사진은 대표 1장만 저장돼요 · 카테고리는 고르면 변경돼요(비워두면 유지)
        </p>
        <p v-if="imageUploading" class="text-dim text-[11.5px]">사진 올리는 중…</p>
        <p v-if="imageError" class="text-red text-[11.5px]" role="alert">{{ imageError }}</p>

        <RoomCreateStep2
          v-model:reserve-price="reservePrice"
          v-model:duration-minutes="durationMinutes"
          v-model:start-type="startType"
          v-model:scheduled-date="scheduledDate"
          v-model:scheduled-time="scheduledTime"
          :errors="shownStep2Errors"
        />

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            class="bg-terra text-on-dark hover:bg-terra-d rounded-xl px-5.5 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
            :disabled="!dirty || saving"
            @click="save"
          >
            {{ saving ? '저장 중…' : '저장' }}
          </button>
          <button
            type="button"
            class="border-line text-dim rounded-xl border px-5 py-3 text-[13.5px] font-semibold transition"
            @click="cancel"
          >
            취소
          </button>
          <span v-if="!dirty" class="text-faint text-[11.5px]">변경한 내용이 없어요</span>
        </div>
        <p v-if="saveError" class="text-red text-[12px]" role="alert">{{ saveError }}</p>
      </div>
    </div>
  </div>
</template>
