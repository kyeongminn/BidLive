<script setup lang="ts">
// LIVE·ROOM·BID-03·CHAT-06 판매자 콘솔 (FE1, 송출 프리뷰만 FE2) — data-screen="console".
// 대기(시작 전)와 라이브(진행 중)를 한 라우트가 겸한다. 종료는 결과(/result)·유찰(/nosale)이 받는다.
//
// 지표·타이머의 단일 소스는 `live` 스토어(FE2 소유)다 — 읽기만 하고 쓰지 않는다.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { extendAuction } from '@/shared/api/bids'
import { getQuestionQueue, resolveQuestion, type QuestionQueueItem } from '@/shared/api/questions'
import { getAuctionRoom, startAuctionRoom, type AuctionRoomDetail } from '@/shared/api/rooms'
import { isMockApi } from '@/shared/api/mock'
import { API_ERROR_CODE, hasErrorCode, toApiError } from '@/shared/api/errors'
import { useCountdown } from '@/shared/lib/useCountdown'
import { useLiveStore } from '@/stores/live'
// LIVE-02 방송 종료는 FE2 소유 모듈의 함수다 — import만 하고 그 파일은 수정하지 않는다.
import { endLiveStream } from '@/features/live/media/api'
// 답변 완료로 큐에서 먼저 지운 질문을 소켓 핸들러에 알려, QUESTION_REMOVED 에코의 헛경고를 막는다(S15P11A704-364, FE2 제공).
import { expectQuestionRemoval } from '@/features/live/socket/handlers'
import { useRoomDelete } from '@/features/room/useRoomDelete'
import BroadcastSlot from './BroadcastSlot.vue'
import ConsoleMetrics from './ConsoleMetrics.vue'
import QuestionQueue from './QuestionQueue.vue'

const route = useRoute()
const router = useRouter()
const live = useLiveStore()

const auctionId = computed(() => Number(route.params.id))
const room = ref<AuctionRoomDetail | null>(null)
const loadError = ref<string | null>(null)

// RoomEditView.vue가 status !== 'WAITING'일 때 여기로 replace하며 안내 사유를 쿼리로 넘긴다
// (spec 「라우트·진입·복귀」). 조용히 튕기면 "방 수정" 버튼이 안 먹은 줄 알기 쉬워 한 줄 문구로 보여준다.
const consoleNotice = ref<string | null>(
  route.query.notice === 'edit-unavailable'
    ? '지금은 방을 수정할 수 없어요 · 대기 중일 때만 가능해요'
    : null,
)
if (route.query.notice !== undefined) {
  const { notice: _notice, ...rest } = route.query
  void router.replace({ query: rest })
}

// 목 모드 시연 토글 (와이어프레임 demorow). 실 모드에서는 노출하지 않는다 —
// 진행 상태는 서버 판정이라 클라이언트가 고르는 값이 아니다.
const demoState = ref<'wait' | 'live' | null>(null)

const displayState = computed<'wait' | 'live'>(() => {
  if (isMockApi() && demoState.value !== null) return demoState.value
  return live.auctionStatus === 'LIVE' ? 'live' : 'wait'
})

const roomTitle = computed(() => room.value?.title ?? '')

// BID-05 서버 권위 타이머 — endsAt + serverOffset이 단일 소스다 (규칙 5: Date.now() 단독 계산 금지).
const serverOffset = computed(() => live.serverOffset)
const {
  remainingMs,
  display: remainingDisplay,
  urgent: remainingUrgent,
} = useCountdown(() => live.endsAt, { serverOffset })

// 시작 예정 시각도 같은 규칙으로 센다. TIME_SYNC 전이면 '--:--'가 그대로 나온다.
const scheduledAtMs = computed(() => {
  const raw = room.value?.scheduledAt ?? null
  if (raw === null) return null
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? null : ms
})
const { display: startsInDisplay } = useCountdown(scheduledAtMs, { serverOffset })

// 대기 인원 — 소켓(LIVE-03)이 갱신하기 전에는 방 상세(REST)가 준 값이 초기값이다.
const viewerCount = computed(() => live.viewerCount ?? room.value?.viewerCount ?? null)

// 알림 신청 수 — 방 상세만 주는 값이고 갱신 이벤트는 없다. 판매자·관리자 외에는 서버가 null을 준다.
const notificationCount = computed(() => room.value?.notificationCount ?? null)

// ── 판매자 액션 (ROOM-06 시작 · BID-03 연장) ──

/** `auction_room.extension_count BETWEEN 0 AND 3` */
const MAX_EXTENSIONS = 3

const actionPending = ref(false)
const actionError = ref<string | null>(null)

/**
 * 판매자(호스트)가 아님 — 방 상세의 `isSeller`가 단일 판정 근거다 (S15P11A704-326에서 신설).
 *
 * 예전에는 질문 큐 조회가 호스트 전용이라는 **성질에 얹어** 403으로 우회 판정했다.
 * 그 API의 권한 정책이 바뀌면 콘솔 가드가 조용히 풀리는 구조라 서버 플래그로 바꿨다.
 * 상세를 못 불러온 동안(null)은 잠그지 않는다 — 로딩 중을 "판매자 아님"으로 단정하면
 * 판매자에게 안내 카드가 깜빡인다. 서버는 어차피 액션마다 다시 검증한다.
 */
/**
 * 서버가 판매자 전용 요청을 거절했다 — `isSeller`가 true인데도 403이 오는 경우.
 * 정상이라면 안 생기지만, 생겼다면 화면 판정이 아니라 **서버가 맞다.**
 */
const sellerRejectedByServer = ref(false)

const notSeller = computed(
  () => sellerRejectedByServer.value || (room.value !== null && !room.value.isSeller),
)

/**
 * 연장 응답이 알려준 잔여 횟수. 스토어(FE2 소유)에 쓰지 않고 화면이 들고 있는다.
 * 스냅샷의 `remainingExtensions`가 아직 null인 동안의 표시 근거이기도 하다.
 */
const remainingExtensionsFromResponse = ref<number | null>(null)
const remainingExtensions = computed(
  () => live.remainingExtensions ?? remainingExtensionsFromResponse.value,
)

/**
 * 남은 시간 1분 미만이면 연장 불가 (BID-03, 서버도 `EXTENSION_TOO_LATE`로 막는다).
 * 잔여 횟수를 **모르는 동안(null)은 막지 않는다** — 없는 값을 0으로 단정하면
 * 서버가 허용하는 연장을 화면이 임의로 잠그게 된다. 한도 판정은 서버(`EXTENSION_LIMIT_EXCEEDED`)가 한다.
 */
const canExtend = computed(
  () =>
    !actionPending.value &&
    (remainingExtensions.value === null || remainingExtensions.value > 0) &&
    remainingMs.value !== null &&
    remainingMs.value >= 60_000,
)

function applyActionError(error: unknown) {
  const apiError = toApiError(error)
  if (hasErrorCode(apiError, API_ERROR_CODE.NOT_AUCTION_SELLER)) {
    sellerRejectedByServer.value = true
    return
  }
  actionError.value = apiError.message
}

async function startNow() {
  if (actionPending.value) return
  actionPending.value = true
  actionError.value = null
  try {
    await startAuctionRoom(auctionId.value)
    // 실 모드에서는 서버가 상태 전이를 이벤트로 알려준다. 목에는 그럴 주체가 없어 시연 상태만 바꾼다.
    if (isMockApi()) demoState.value = 'live'
  } catch (error) {
    applyActionError(error)
  } finally {
    actionPending.value = false
  }
}

async function extendFiveMinutes() {
  if (!canExtend.value) return
  actionPending.value = true
  actionError.value = null
  try {
    const result = await extendAuction(auctionId.value)
    remainingExtensionsFromResponse.value = result.remainingExtensions
  } catch (error) {
    applyActionError(error)
  } finally {
    actionPending.value = false
  }
}

/**
 * 방송 종료는 되돌릴 수 없다 — 한 번 더 누르게 해서 오조작을 막는다.
 * 확인 상태를 무기한 열어 두면 한참 뒤 무심코 누른 클릭이 곧바로 종료가 되므로 5초 뒤 자동으로 닫는다.
 */
const endConfirming = ref(false)
const END_CONFIRM_TIMEOUT_MS = 5_000
let endConfirmTimer: ReturnType<typeof setTimeout> | null = null

function disarmEndConfirm() {
  endConfirming.value = false
  if (endConfirmTimer !== null) {
    clearTimeout(endConfirmTimer)
    endConfirmTimer = null
  }
}

async function endBroadcast() {
  if (actionPending.value) return
  if (!endConfirming.value) {
    endConfirming.value = true
    endConfirmTimer = setTimeout(disarmEndConfirm, END_CONFIRM_TIMEOUT_MS)
    return
  }
  disarmEndConfirm()
  actionPending.value = true
  actionError.value = null
  try {
    await endLiveStream(auctionId.value)
    // 실 모드에서는 종료 이벤트가 상태를 바꾼다. 목에는 그 주체가 없어 시연 상태만 되돌린다.
    if (isMockApi()) demoState.value = 'wait'
  } catch (error) {
    applyActionError(error)
  } finally {
    actionPending.value = false
  }
}

// ── ROOM-04 방 삭제 (콘솔 두 진입점이 공유) ──

const {
  confirming: deleteConfirming,
  pending: deletePending,
  error: deleteError,
  requestDelete,
} = useRoomDelete(() => auctionId.value)

// ── CHAT-06 질문 큐 ──
//
// 질문은 채팅 버퍼가 아니라 전용 API가 소스다 — 식별자(`questionId` ULID)도 다르고, 조회는 PENDING만 돌려준다.
// REST로 시드한 뒤 소켓 /questions(QUESTION_ADDED/REMOVED)가 실시간 유지한다 — 단일 소스는 live.questions(S15P11A704-364).

const questionError = ref<string | null>(null)
/** 지금 답변 완료 요청이 나가 있는 질문들. 질문끼리 독립이라 하나씩 잠근다 */
const resolvingQuestionIds = ref<string[]>([])

/**
 * 진입 시 미리 받아 둘 페이지 수 — 20건씩 5페이지(100건).
 *
 * 상한 자체는 남긴다: 대기 질문이 수백 건이면 그만큼 진입이 느려지고, 판매자는 어차피 위에서부터 답한다.
 * 바꾼 것은 **거기서 끝나지 않는다**는 점이다 (S15P11A704-371) — 남은 커서를 들고 있다가
 * 「더 보기」로 이어 받는다.
 *
 * 예전에는 조용히 잘린 채 끝났다. 주석은 그 잔여를 소켓 배선(-328/-364)에 떠넘기고 있었는데
 * **사실이 아니다** — `/questions`는 신규 `QUESTION_ADDED` 델타만 나르므로 잘린 구간은 영영 안 들어온다.
 * 재연결 재시드도 같은 REST 경로라 같은 자리에서 잘린다. 판매자는 답변 안 한 질문이 남았는데
 * 큐에 안 보이는 상태를 겪는다.
 *
 * 정렬이 `createdAt ASC`라 잘리는 쪽은 **최근 질문**이다. 그래서 이어 받은 페이지는 뒤에 붙인다.
 */
const QUESTION_SEED_PAGES = 5

/** 아직 안 받은 다음 페이지의 커서. null이면 더 없다 */
const questionsCursor = ref<string | null>(null)
const questionsLoadingMore = ref(false)
const hasMoreQuestions = computed(() => questionsCursor.value !== null)

async function loadQuestions() {
  questionError.value = null
  try {
    const items: QuestionQueueItem[] = []
    let cursor: string | null = null
    for (let page = 0; page < QUESTION_SEED_PAGES; page += 1) {
      const result = await getQuestionQueue(auctionId.value, cursor === null ? {} : { cursor })
      items.push(...result.items)
      cursor = result.hasNext ? result.nextCursor : null
      if (cursor === null) break
    }
    // 상한에 걸려 남은 자리를 기억한다. 다 받았으면 null이라 「더 보기」가 안 뜬다.
    // ⚠️ 재시드(재연결)는 여기서 다시 시작하므로, 「더 보기」로 받아 둔 뒤쪽은 한 번 떨어진다.
    //    소켓이 붙은 뒤의 재시드라 드문 경로이고, 다시 눌러 받을 수 있으니 그대로 둔다.
    questionsCursor.value = cursor
    // 스토어를 시드한다(단일 소스). 소켓이 이미 추가한 항목이 있으면 dedupe해 유지 — 시드가 델타를 덮지 않게.
    const seeded = items.map((i) => ({
      questionId: i.questionId,
      nickname: i.nickname,
      content: i.content,
    }))
    const seededIds = new Set(seeded.map((q) => q.questionId))
    const socketOnly = live.questions.filter((q) => !seededIds.has(q.questionId))
    live.questions = [...seeded, ...socketOnly]
  } catch (error) {
    const apiError = toApiError(error)
    // 질문 큐는 호스트 전용이라 아니면 여기서 막힌다. 이제 진입 판정은 `isSeller`가 하고,
    // 이건 서버가 화면 판정과 다르게 본 경우의 방어다.
    if (hasErrorCode(apiError, API_ERROR_CODE.NOT_AUCTION_HOST)) {
      sellerRejectedByServer.value = true
      return
    }
    questionError.value = apiError.message
  }
}

/**
 * 상한에 걸려 남은 질문을 한 페이지씩 이어 받는다 (S15P11A704-371).
 * 큐가 `createdAt ASC`라 뒤에 붙이는 것이 시간 순서와 맞는다.
 */
async function loadMoreQuestions() {
  const cursor = questionsCursor.value
  if (cursor === null || questionsLoadingMore.value) return
  questionsLoadingMore.value = true
  questionError.value = null
  try {
    const result = await getQuestionQueue(auctionId.value, { cursor })
    questionsCursor.value = result.hasNext ? result.nextCursor : null
    // 소켓이 먼저 넣었거나 앞 페이지에 있던 것은 뺀다 — 시드와 같은 dedupe 규칙이다.
    const known = new Set(live.questions.map((q) => q.questionId))
    const appended = result.items
      .filter((item) => !known.has(item.questionId))
      .map((item) => ({
        questionId: item.questionId,
        nickname: item.nickname,
        content: item.content,
      }))
    live.questions = [...live.questions, ...appended]
  } catch (error) {
    questionError.value = toApiError(error).message
  } finally {
    questionsLoadingMore.value = false
  }
}

/**
 * 답변 완료 = PENDING → RESOLVED. 이미 처리된 질문도 204라 재시도가 안전하다.
 * 잠금은 **질문 단위**다 — 다른 질문 처리를 막을 이유가 없다.
 */
async function markAnswered(questionId: string) {
  if (resolvingQuestionIds.value.includes(questionId)) return
  resolvingQuestionIds.value = [...resolvingQuestionIds.value, questionId]
  try {
    await resolveQuestion(auctionId.value, questionId)
    expectQuestionRemoval(questionId) // 서버 QUESTION_REMOVED 에코가 "이미 없음" 헛경고를 울리지 않게(리뷰 nit)
    live.questions = live.questions.filter((item) => item.questionId !== questionId)
  } catch (error) {
    const apiError = toApiError(error)
    // 이미 없는 질문이면 화면에서도 지운다 — 서버 기준으로 처리가 끝난 항목이다
    if (hasErrorCode(apiError, API_ERROR_CODE.QUESTION_NOT_FOUND)) {
      expectQuestionRemoval(questionId)
      live.questions = live.questions.filter((item) => item.questionId !== questionId)
      return
    }
    questionError.value = apiError.message
  } finally {
    resolvingQuestionIds.value = resolvingQuestionIds.value.filter((id) => id !== questionId)
  }
}

// 재연결 시 질문 큐 재시드 — /questions 구독은 onConnect마다 다시 걸리지만 REST 시드는 마운트 1회뿐이라,
// 끊긴 사이 놓친 QUESTION_ADDED/REMOVED 구간이 영영 빈다(메인 토픽의 스냅샷 재생 같은 장치가 질문 큐엔 없음, 리뷰 1).
// 시드가 dedupe 병합이라 재실행이 안전하다. 'reconnecting'→'connected' 전이에만 걸어 첫 연결의 중복 로드를 피한다.
watch(
  () => live.connectionStatus,
  (status, prev) => {
    if (status === 'connected' && prev === 'reconnecting') void loadQuestions()
  },
)

/** 마운트가 끝나기 전에 화면을 떠났는지. 그 경우 뒤늦게 붙은 연결을 되돌려야 한다 */
let cancelled = false

onMounted(async () => {
  // 연결을 첫 await 앞에서 시작한다 — 방 상세를 기다리는 동안 지표가 비어 있지 않게.
  // 정리는 **연결 프라미스에만** 건다. 질문 큐(실 모드에서 최대 5번 순차 요청)까지 기다리면
  // 그 시간만큼 뷰 없는 소켓이 스토어를 갱신하고, 다음 화면이 그 값을 읽는다.
  const connecting = live.connect(auctionId.value)
  void connecting.then(() => {
    if (cancelled) void live.disconnect()
  })

  try {
    room.value = await getAuctionRoom(auctionId.value)
  } catch (error) {
    loadError.value = toApiError(error).message
  }
  await Promise.all([connecting, loadQuestions()])
})

onUnmounted(() => {
  cancelled = true
  if (endConfirmTimer !== null) clearTimeout(endConfirmTimer)
  // ⚠️ `$reset()`은 **동기로 먼저** 부른다. 프라미스(`disconnect()`) 뒤에 붙이면
  // 그 사이 라우터가 다음 컴포넌트를 마운트해 채운 상태를 뒤늦게 지운다
  // (실 모드 disconnect는 소켓 청크를 동적 import 하느라 더 늦다). LiveView도 동기로 부른다.
  live.$reset()
  void live.disconnect()
})
</script>

<template>
  <main class="bg-cream min-h-screen px-6 py-8">
    <!-- 판매자 아님 — 방 상세의 `isSeller`가 판정한다 (S15P11A704-326) -->
    <div v-if="notSeller" class="mx-auto w-full max-w-[560px] py-20 text-center">
      <p class="text-ink text-lg font-bold">이 방의 판매자만 진행 콘솔을 쓸 수 있어요</p>
      <p class="text-dim mt-2 text-[13px]">구매자 화면에서 참여할 수 있습니다.</p>
      <RouterLink
        :to="{ name: 'live', params: { id: auctionId } }"
        class="bg-ink text-on-dark mt-5 inline-block rounded-xl px-5 py-3 text-sm font-semibold"
      >
        라이브로 이동
      </RouterLink>
    </div>

    <div v-else class="mx-auto w-full max-w-[1180px]">
      <h1 class="text-ink mb-4.5 text-[28px] font-bold tracking-tight">진행 콘솔</h1>

      <p
        v-if="consoleNotice"
        class="bg-slate-tint text-slate-tint-text mb-4 rounded-xl px-4 py-3 text-[13px]"
      >
        {{ consoleNotice }}
      </p>
      <p v-if="loadError" class="text-red mb-4 text-[13px]" role="alert">{{ loadError }}</p>

      <!--
        우측 열 `400px` — 프리뷰가 `aspect-video w-full`이라 **열 폭이 곧 프리뷰 크기**다.
        와이어프레임은 `320px`이었는데, 그건 프리뷰 자리가 `height:150px` 회색 자리표시자일 때
        맞춘 폭이다. 실제 카메라는 16:9라 320px에서 약 288×162px가 되고, 판매자가 송출 전
        자기 구도·조명을 점검하기엔 작다. 400px에서 약 368×207px.
        왼쪽은 여전히 800px 이상이라 지표 3박스가 눌리지 않는다.

        **와이어프레임도 같이 고쳤다** (디자인 레포 PR #8: 열 400px + 자리표시자 16:9).
        구현만 바꿔 두면 다음에 대조하는 사람이 되돌린다 — 근거는 docs/02 「console 담당」.
      -->
      <div class="grid gap-4 lg:grid-cols-[1fr_400px]">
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

          <ConsoleMetrics
            :state="displayState"
            :bid-count="live.bidCount"
            :participant-count="live.participantCount"
            :viewer-count="viewerCount"
            :notification-count="notificationCount"
            :remaining-display="remainingDisplay"
            :remaining-urgent="remainingUrgent"
            :starts-in-display="startsInDisplay"
          />

          <!-- 라이브 액션 -->
          <div v-if="displayState === 'live'" class="mt-5">
            <div class="flex flex-wrap items-center gap-3">
              <button
                type="button"
                class="bg-terra text-on-dark hover:bg-terra-d rounded-xl px-5.5 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                :disabled="!canExtend"
                @click="extendFiveMinutes"
              >
                ＋ 방송 5분 연장
              </button>
              <span class="text-faint text-[12.5px] tabular-nums">
                잔여
                <b class="text-ink">{{ remainingExtensions ?? '—' }} / {{ MAX_EXTENSIONS }}회</b>
              </span>
            </div>
            <p class="text-faint mt-2 text-[11.5px]">※ 남은 시간 1분 미만에는 연장할 수 없어요</p>
          </div>

          <!-- 대기 액션 -->
          <div v-else class="mt-5">
            <div class="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                class="bg-terra text-on-dark hover:bg-terra-d rounded-xl px-5.5 py-3 text-sm font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                :disabled="actionPending"
                @click="startNow"
              >
                지금 시작하기
              </button>
              <RouterLink
                :to="`/rooms/${auctionId}/edit`"
                class="border-line text-dim rounded-xl border px-4.5 py-3 text-[13.5px] font-semibold transition"
              >
                방 수정
              </RouterLink>
              <button
                type="button"
                class="rounded-xl border px-4.5 py-3 text-[13.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45"
                :class="deleteConfirming ? 'border-red text-red' : 'border-line text-dim'"
                :disabled="deletePending"
                @click="requestDelete"
              >
                {{ deleteConfirming ? '한 번 더 누르면 삭제' : '방 삭제' }}
              </button>
            </div>
            <p class="text-faint mt-2 text-[11.5px]">
              ※ 예정 시각 전에도 시작할 수 있어요 · 시작하면 대기 중인 참여자가 자동으로 넘어와요.
              방 수정·삭제는 시작 전에만 가능해요
            </p>
          </div>

          <p v-if="actionError" class="text-red mt-3 text-[12px]" role="alert">{{ actionError }}</p>
          <p v-if="deleteError" class="text-red mt-2 text-[12px]" role="alert">{{ deleteError }}</p>

          <QuestionQueue
            :items="live.questions"
            :resolving-ids="resolvingQuestionIds"
            :has-more="hasMoreQuestions"
            :loading-more="questionsLoadingMore"
            @answer="markAnswered"
            @more="loadMoreQuestions"
          />
          <p v-if="questionError" class="text-red mt-2 text-[11.5px]" role="alert">
            {{ questionError }}
          </p>
        </section>

        <!--
          `self-start` — 그리드 아이템은 기본으로 왼쪽 열 높이에 맞춰 늘어난다. 왼쪽은
          지표 3박스 + 연장 + 질문 큐라 훨씬 길어서, 이 카드가 내용이 끝난 뒤로 빈 채 이어졌다.
          내용 높이로 두면 그 빈칸이 사라진다.
        -->
        <aside class="bg-surface border-line self-start rounded-2xl border p-4">
          <BroadcastSlot
            :state="displayState"
            :pending="actionPending"
            :confirming="endConfirming"
            :delete-confirming="deleteConfirming"
            :delete-pending="deletePending"
            @end="endBroadcast"
            @delete="requestDelete"
          />
        </aside>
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
