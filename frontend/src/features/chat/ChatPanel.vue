<script setup lang="ts">
// ChatPanel — 대기방·라이브 공용 채팅 패널 (FE2, CHAT-01·02·06)
//
// props 계약: docs/03-역할-경계-합의.md §5. 데이터는 live 스토어(handlers가 갱신), 전송은 sendChat(204).
// 슬롯 부모(LiveLayout #chat)를 100% 채우고 자체 크기·위치는 잡지 않는다(docs/02). 색·폰트는 토큰만(규칙 1).
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { CHAT_OLDER_MAX, useLiveStore, type ChatMessage } from '@/stores/live'
import { appendedRowCount, prependedRowCount, removedRowIndices } from './chatScroll'
import LockNote from '@/shared/ui/LockNote.vue'

const props = withDefaults(
  defineProps<{
    /** 방 id (계약상 필수). 현재 live 스토어는 단일 방이라 읽기엔 미사용이나 방 스코프를 명시한다 */
    roomId: number
    /** CHAT-06 질문 강조 — 켜면 질문 메시지에 슬레이트 틴트 배경을 준다(라이브에서 켬) */
    highlightQuestions?: boolean
    /** 입력 잠금 — 방송 종료 후 등 */
    disabled?: boolean
    /** 헤더 라벨 — 대기방은 '대기 채팅', 라이브는 '실시간 채팅' */
    title?: string
    /** 정적 안내 스트립 — 대기방의 "시작 전에도 질문 남길 수 있어요" 같은 문맥 안내(서버 공지 pinnedNotice와 별개) */
    hint?: string
    /** disabled일 때 잠금 문구 — 사유가 문맥마다 달라 컨테이너가 지정한다(기본: 종료 후) */
    disabledText?: string
  }>(),
  {
    highlightQuestions: false,
    disabled: false,
    title: '실시간 채팅',
    hint: undefined,
    disabledText: undefined,
  },
)

const live = useLiveStore()

const messages = computed(() => live.chat)
const pinned = computed(() => live.pinnedNotice)

// 과거 조회 보관 상한 도달 여부(S15P11A704-406) — 넘으면 더 안 불러오고 「여기까지만」 안내를 띄운다.
const atOlderCap = computed(
  () => live.chat.reduce((n, m) => (m.older ? n + 1 : n), 0) >= CHAT_OLDER_MAX,
)

// 입력 잠금 사유: 종료 등(disabled) 또는 검열 뮤트(AI-05, CHAT_MUTED)
const locked = computed(() => props.disabled || live.muted)
const lockText = computed(() => {
  if (props.disabled) return props.disabledText ?? '🔒 종료된 방송이라 채팅을 보낼 수 없어요.'
  // 뮤트 해제 시각은 서버값(mutedUntil) 기준 표시(규칙 5). 재접속 복원 전(null, S15P11A704-300)이면 폴백 문구.
  if (live.mutedUntil !== null) {
    const t = new Date(live.mutedUntil)
    const hh = String(t.getHours()).padStart(2, '0')
    const mm = String(t.getMinutes()).padStart(2, '0')
    return `🔒 채팅이 ${hh}:${mm}까지 제한되었어요.`
  }
  return '🔒 채팅이 일시 제한되었어요. 잠시 후 다시 시도해 주세요.'
})

const draft = ref('')
const asQuestion = ref(false)

// AI-05 개인 검열 경고(MODERATION_WARNING) — 발신자에게만 일시 배너로 띄우고 몇 초 뒤 사라진다.
// 스토어의 moderationWarning.id가 바뀔 때마다(같은 사유 반복 포함) 다시 띄운다. 입력 잠금은 CHAT_MUTED(locked) 담당.
const WARNING_VISIBLE_MS = 6000
const warningText = ref<string | null>(null)
let warningTimer: ReturnType<typeof setTimeout> | null = null
watch(
  () => live.moderationWarning,
  (w) => {
    if (!w) {
      // 스토어에서 경고가 지워지면($reset·방 재입장) 떠 있던 토스트도 즉시 내린다(리뷰 3).
      warningText.value = null
      if (warningTimer !== null) {
        clearTimeout(warningTimer)
        warningTimer = null
      }
      return
    }
    // reason이 표시용 문구인지 서버 코드(PROFANITY 등)인지 미확정이라(BE 234/245 확인 대기), 확정 전까진
    // 코드가 사용자에게 그대로 노출되지 않도록 **항상 폴백 문구**를 띄우고 reason은 콘솔로만 남긴다(리뷰 1).
    // 표시용 문구로 확정되면 아래 폴백을 reason 노출로 바꾼다.
    if (w.reason) console.warn('[chat] MODERATION_WARNING reason:', w.reason)
    warningText.value = '부적절한 내용으로 검열 경고를 받았어요'
    if (warningTimer !== null) clearTimeout(warningTimer)
    warningTimer = setTimeout(() => {
      warningText.value = null
    }, WARNING_VISIBLE_MS)
  },
)
onUnmounted(() => {
  if (warningTimer !== null) clearTimeout(warningTimer)
})

// 검열 상태 표시 정책 (AI-05, 확정 S15P11A704-303). 값 목록: shared/api/types ModerationStatus
// (PENDING | PASSED | FLAGGED | BLOCKED).
//  - BLOCKED : 확정 차단 → 내용을 가린다("검열로 가려진 메시지예요").
//  - FLAGGED : AI가 의심했으나 미확정 → 내용은 그대로 보이되 '검토 중' 표식만 붙인다.
//              (오탐인 정상 메시지를 가리지 않으면서 검열 신호는 surface — BLOCKED처럼 가리지 않는다.)
//  - PENDING/PASSED/null : 정상 노출. PENDING은 아직 판정 전이며, 서버 판정이 나면 에코로
//              moderationStatus가 승격돼(handlers.handleChatMessage) FLAGGED/BLOCKED 표시로 바뀐다.
const isBlocked = (m: ChatMessage) => m.moderationStatus === 'BLOCKED'
const isFlagged = (m: ChatMessage) => m.moderationStatus === 'FLAGGED'

const listEl = ref<HTMLElement | null>(null)
function scrollToBottom() {
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight
}

// 바닥 근처(40px 이내) 판정 — 여기 있으면 새 메시지에 맞춰 내려가고, 위로 읽는 중이면 그대로 둔다
// (라이브는 수 초 간격으로 들어와 자동 스크롤하면 읽기가 불가능해짐).
function nearBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight < 40
}

// 위로 과거를 읽는 중 쌓인 새 메시지 수 — 하단 "새 메시지" pill로 안내한다(S15P11A704-375).
const unreadCount = ref(0)
const unreadLabel = computed(() => (unreadCount.value > 99 ? '99+' : String(unreadCount.value)))

// 내가 보낸 직후엔 스크롤 위치와 무관하게 바닥으로 — 아래 watch가 이 프레임을 '바닥으로 간주'하게 한다.
let pinNextToBottom = false

// 사용자가 실패 행을 '닫기'로 지운 프레임은 트림 보정을 건너뛴다(S15P11A704-400 리뷰 2) — 지운 행은 시야 안이라
// 아래가 위로 당겨질 뿐이고, 여기에 scrollTop 보정까지 걸면 화면이 한 행 더 튄다.
let skipTrimOnce = false

// chat 배열은 매 갱신마다 **새 참조로 교체**된다(handlers·sendChat). 상한(CHAT_KEEP) 도달 후엔 length가
// 고정돼 length 기준 watch는 새 메시지를 놓친다(VibeOverlay.vue:22-23와 같은 함정) — 참조 변화를 본다.
function keyOf(m: ChatMessage): string | number {
  return m.clientMessageId ?? m.id
}

// 브라우저가 overflow-anchor를 지원하면(Chrome·FF) 앞단 제거를 네이티브 스크롤 앵커링이 이미 보정하므로
// 수동 보정을 하지 않는다(이중 보정 방지 + 멀쩡한 경로 무변경). 미지원(Safari)에서만 아래 수동 보정이 돈다(S15P11A704-392).
const supportsScrollAnchor =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('overflow-anchor', 'auto')

// 사라진 행들이 차지하던 픽셀 높이를 옛 DOM에서 합산한다(S15P11A704-392, 399). 각 제거 행의 세로 점유는
// 「다음 행의 offsetTop − 이 행의 offsetTop」(자기 높이 + 뒤 간격)이라, 제거가 중간·불연속이어도 정확하다.
// 메시지 행만 [data-chat-row]로 집는다 — el.children 순서에 기대지 않아 날짜 구분선·시스템 행이 껴도 안전(리뷰 3).
// jsdom 등 레이아웃이 없으면 offsetTop이 0이라 보정이 no-op(무해).
function measureRemovedPx(el: HTMLElement, indices: number[]): number {
  if (indices.length === 0) return 0
  const rows = el.querySelectorAll<HTMLElement>('[data-chat-row]')
  let sum = 0
  for (const i of indices) {
    const row = rows[i]
    if (!row) continue
    const nextRow = rows[i + 1]
    const bottom = nextRow ? nextRow.offsetTop : el.scrollHeight
    sum += bottom - row.offsetTop
  }
  return sum
}

// 앞에 붙은 행 블록의 픽셀 높이를 갱신 후 새 DOM에서 잰다(과거 조회 prepend, S15P11A704-379) —
// 첫 생존(기존) 행의 offsetTop 차이 = 앞에 끼운 블록 높이(간격 포함). 전부 새거면(초기 로드) 앵커 기준이 없어 0.
function measurePrependedPx(el: HTMLElement, count: number): number {
  if (count <= 0) return 0
  const rows = el.querySelectorAll<HTMLElement>('[data-chat-row]')
  const first = rows[0]
  const boundary = rows[count]
  if (!first || !boundary) return 0
  return boundary.offsetTop - first.offsetTop
}

watch(messages, async (next, prev) => {
  const el = listEl.value
  if (!el) return
  if (next.length === 0) {
    unreadCount.value = 0 // $reset·방 전환
    return
  }
  const pinned = pinNextToBottom
  pinNextToBottom = false
  const wasNearBottom = pinned || nearBottom(el)
  // 새 (라이브) 메시지 수는 **꼬리에 붙은 새 키 수**로 센다(prependedRowCount의 대칭, 리뷰 2). 과거 조회 prepend는
  // 꼬리가 그대로라 0, 에코 승격도 clientMessageId 보존이라 0 — 내 메시지 승격·prepend를 새 메시지로 오인하지 않는다.
  const appended = appendedRowCount(prev.map(keyOf), next.map(keyOf))
  // 위로 읽는 중(바닥 아님)이고 네이티브 앵커링이 없을 때만 수동 보정한다. 트림(제거)은 갱신 전 옛 DOM에서 잰다.
  // 단, 사용자가 닫기로 지운 프레임은 보정을 건너뛴다(리뷰 2 — 지운 행이 시야 안이라 보정하면 오히려 튄다).
  const manual = !wasNearBottom && !supportsScrollAnchor
  const skipTrim = skipTrimOnce
  skipTrimOnce = false
  const trimmedPx =
    manual && !skipTrim
      ? measureRemovedPx(el, removedRowIndices(prev.map(keyOf), next.map(keyOf)))
      : 0
  const prependedCount = manual ? prependedRowCount(prev.map(keyOf), next.map(keyOf)) : 0
  await nextTick()
  if (wasNearBottom) {
    scrollToBottom()
    unreadCount.value = 0
  } else {
    // 잘린 앞단만큼 위로 밀리면 scrollTop을 줄이고(392·399), 앞에 붙은 과거 메시지 높이만큼은 늘려(379) 읽던 위치를 고정한다.
    if (trimmedPx > 0) el.scrollTop = Math.max(0, el.scrollTop - trimmedPx)
    if (prependedCount > 0) el.scrollTop += measurePrependedPx(el, prependedCount)
    if (appended > 0) unreadCount.value += appended
  }
})

// 상단 근처에 닿으면 이전 메시지를 불러온다(과거 조회, S15P11A704-379). 중복은 store가 loadingOlder로 막는다.
const LOAD_OLDER_THRESHOLD_PX = 80

// 사용자가 스크롤로 바닥에 되돌아오면 미읽음을 해제하고, 상단에 닿으면 과거를 로드한다.
function onScroll() {
  const el = listEl.value
  if (!el) return
  if (nearBottom(el)) unreadCount.value = 0
  if (
    el.scrollTop <= LOAD_OLDER_THRESHOLD_PX &&
    live.chatHasMore &&
    !live.chatLoadingOlder &&
    !atOlderCap.value // 보관 상한 도달이면 더 안 부른다(406) — store도 가드하지만 스크롤마다 호출하지 않게
  ) {
    void live.loadOlderChat()
  }
}

// "새 메시지" pill 클릭 — 최신으로 이동하고 미읽음 해제.
function jumpToLatest() {
  scrollToBottom()
  unreadCount.value = 0
}

// 전송 실패 행 조치 (S15P11A704-400) — 같은 clientMessageId로 재시도(멱등)하거나 닫는다.
function retryFailed(m: ChatMessage) {
  if (m.clientMessageId) live.retryChat(m.clientMessageId)
}
function dismissFailed(m: ChatMessage) {
  if (!m.clientMessageId) return
  skipTrimOnce = true // 지운 행은 시야 안 — 트림 보정 건너뛰기(리뷰 2). dismiss가 chat을 바꿔 watch가 소비한다.
  live.dismissChatFailed(m.clientMessageId)
}

function send() {
  if (locked.value || !draft.value.trim()) return
  // 내 메시지는 위치와 무관하게 바닥으로 보내고, 미읽음으로 오인하지 않게 한다(위 watch가 pinned로 처리).
  // pinNextToBottom은 아래 sendChat이 반드시 chat을 교체해 watch가 돌 때 소비된다 — 안 돌면 다음 남의
  // 메시지에서 잘못 소비되므로, 이 함수의 가드가 sendChat의 내부 가드(muted·빈 문자열)를 이미 덮어야 한다:
  // locked = props.disabled || live.muted(muted 커버), !draft.trim()(빈 문자열 커버). 사이에 await이 없어
  // 같은 tick이라 경합도 없다. ⚠️ sendChat에 가드가 더 붙으면 여기 조건도 함께 맞춰야 이 소비 보장이 유지된다.
  pinNextToBottom = true
  live.sendChat(draft.value, asQuestion.value)
  draft.value = ''
  asQuestion.value = false
}
</script>

<template>
  <div
    class="bg-surface border-line relative flex h-full flex-col overflow-hidden rounded-[14px] border"
  >
    <!-- 헤더 -->
    <div class="border-line text-ink flex-none border-b px-4 py-3 text-[13.5px] font-semibold">
      {{ title }}
    </div>

    <!-- AI-05 개인 검열 경고 토스트 — 발신자에게만, 몇 초 뒤 사라짐. 레드=기능색이라 중립 다크 pill 사용(규칙 1) -->
    <div
      v-if="warningText"
      class="text-on-dark bg-ink/90 absolute top-14 left-1/2 z-[2] flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-2 text-[12px] shadow-lg backdrop-blur-md"
      role="alert"
    >
      <svg
        class="h-3.5 w-3.5 flex-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path
          d="M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
        />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
      <span class="truncate">{{ warningText }}</span>
    </div>

    <!-- 정적 안내(대기방 문맥 등) — 서버 공지(pinnedNotice)와 별개. 디자인 원본 `.notice`는 레드 틴트 -->
    <p
      v-if="hint"
      class="border-line bg-terra-tint text-terra-tint-text flex-none border-b px-4 py-2.5 text-[12px] leading-relaxed"
    >
      {{ hint }}
    </p>

    <!-- 고정 공지 (CHAT-02) — 공지는 레드 틴트 -->
    <div
      v-if="pinned?.content"
      class="bg-terra-tint text-terra-tint-text flex flex-none items-start gap-2 px-4 py-2.5 text-[12px] leading-relaxed"
    >
      <svg
        class="mt-0.5 h-3.5 w-3.5 flex-none"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M3 11l14-6v14L3 13Z" />
        <path d="M17 8.5a3 3 0 0 1 0 7" />
      </svg>
      <span>{{ pinned.content }}</span>
    </div>

    <!-- 메시지 목록 -->
    <div class="relative flex min-h-0 flex-1 flex-col">
      <!-- 과거 조회 로딩(S15P11A704-379) — absolute라 목록 높이를 안 밀어(스크롤 앵커링 방해 없음) 상단에 뜬다 -->
      <div
        v-if="live.chatLoadingOlder"
        class="bg-ink text-surface absolute top-2 left-1/2 z-[1] -translate-x-1/2 rounded-full px-3 py-1 text-[11px] shadow-md backdrop-blur-sm"
        role="status"
      >
        이전 메시지 불러오는 중…
      </div>
      <div
        ref="listEl"
        class="min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-3"
        @scroll="onScroll"
      >
        <!-- 과거 조회 끝(S15P11A704-379) — 맨 위에 도달했고 더 없을 때. 인라인이라 스크롤백 최상단에 정적으로 뜬다. -->
        <p
          v-if="!live.chatHasMore && messages.length > 0"
          class="text-faint py-2 text-center text-[11.5px]"
        >
          대화의 처음이에요
        </p>
        <!-- 과거 보관 상한(406) — 서버엔 더 있지만 메모리 방어로 여기까지만. 종료(처음이에요)와 구분한다. -->
        <p
          v-else-if="atOlderCap && messages.length > 0"
          class="text-faint py-2 text-center text-[11.5px]"
        >
          이전 메시지가 많아 여기까지만 불러왔어요
        </p>
        <p v-if="messages.length === 0" class="text-faint py-8 text-center text-[12.5px]">
          아직 채팅이 없어요 — 먼저 인사를 건네보세요
        </p>
        <div
          v-for="m in messages"
          :key="m.clientMessageId ?? m.id"
          data-chat-row
          class="text-[13px] leading-relaxed"
          :class="[
            highlightQuestions && m.isQuestion ? 'bg-slate-tint rounded-[8px] px-2 py-1' : '',
            m.pending ? 'opacity-60' : '',
          ]"
        >
          <span v-if="isBlocked(m)" class="text-faint italic">검열로 가려진 메시지예요</span>
          <template v-else>
            <!-- FLAGGED(미확정 검열) — 내용은 보이되 중립 '검토 중' 표식. 레드는 라이브·입찰 기능색이라 안 쓴다(규칙 1) -->
            <span
              v-if="isFlagged(m)"
              class="bg-line/60 text-dim mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
              title="AI가 검토 중인 메시지예요"
              >검토 중</span
            >
            <span
              v-if="m.isQuestion"
              class="bg-slate-tint text-slate-tint-text mr-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
              >질문</span
            >
            <span class="text-ink mr-1.5 font-semibold">{{ m.nickname ?? '(탈퇴한 사용자)' }}</span>
            <span class="text-dim">{{ m.text }}</span>
            <!-- 전송 실패(S15P11A704-383) — 대기 큐 상한 초과로 폐기됨(재시도 안 됨). 재입력 신호라 흐리게 안 하고
               중립 표식으로 주의를 끈다(레드=기능색이라 배제, 규칙 1) -->
            <!-- 전송 실패(S15P11A704-383·400) — 재시도(같은 clientMessageId, 멱등)·닫기 경로. 레드=기능색이라 배제, 중립 톤 -->
            <span v-if="m.failed" class="ml-1.5 inline-flex items-center gap-1.5 text-[10px]">
              <span class="text-dim font-medium" role="status">· 전송 실패</span>
              <button
                type="button"
                class="text-ink disabled:text-faint font-semibold underline underline-offset-2 hover:no-underline disabled:no-underline"
                :disabled="locked"
                @click="retryFailed(m)"
              >
                다시 시도
              </button>
              <button
                type="button"
                class="text-faint hover:text-dim"
                aria-label="실패한 메시지 닫기"
                @click="dismissFailed(m)"
              >
                닫기
              </button>
            </span>
            <!-- 전송 대기(S15P11A704-376) — 에코 승격 전. 중립색만. 에코 오면 pending 해제돼 사라진다 -->
            <span v-else-if="m.pending" class="text-faint ml-1.5 text-[10px]" title="전송 중"
              >전송 중…</span
            >
          </template>
        </div>
      </div>

      <!-- 위로 읽는 중 새 메시지 도착 안내(S15P11A704-375) — 클릭 시 최신으로 이동. 신호가 아니라 UI
           어포던스라 레드(기능색, 규칙 1) 대신 중립(bg-ink, 전송 버튼과 동일 톤). 개수·동작은 aria-label로 안내 -->
      <button
        v-if="unreadCount > 0"
        type="button"
        class="bg-ink text-surface absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-lg transition-opacity hover:opacity-90 motion-reduce:transition-none"
        :aria-label="`새 메시지 ${unreadLabel}개 — 최신으로 이동`"
        @click="jumpToLatest"
      >
        <svg
          class="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
        새 메시지 {{ unreadLabel }}
      </button>
    </div>

    <!-- 입력 -->
    <div class="border-line flex-none border-t p-3">
      <LockNote v-if="locked" :text="lockText" />
      <template v-else>
        <div class="flex items-end gap-2">
          <textarea
            v-model="draft"
            rows="1"
            placeholder="메시지 입력…"
            aria-label="채팅 메시지"
            class="border-line text-ink focus:border-terra focus:ring-terra-tint bg-surface max-h-24 min-h-[38px] flex-1 resize-none rounded-[10px] border px-3 py-2 text-[13px] outline-none focus:ring-2"
            @keydown.enter.exact.prevent="send"
          />
          <button
            type="button"
            class="bg-ink text-surface rounded-[10px] px-3.5 py-2 text-[13px] font-semibold transition-opacity disabled:opacity-40"
            :disabled="!draft.trim()"
            @click="send"
          >
            전송
          </button>
        </div>
        <label class="text-dim mt-2 flex items-center gap-1.5 text-[12px]">
          <input v-model="asQuestion" type="checkbox" class="accent-slate h-3.5 w-3.5" />
          질문 — 체크하면 판매자가 모아서 확인해요
        </label>
      </template>
    </div>
  </div>
</template>
