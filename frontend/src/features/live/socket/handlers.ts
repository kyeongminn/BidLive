// 소켓 이벤트 핸들러 디스패처 — `{ type, data }` → live 스토어 갱신 (FE2)
//
// docs/03-역할-경계-합의.md §7: 가짜 STOMP 클라이언트는 만들지 않는다. 여기 있는 핸들러가
// **실소켓과 목 드라이버가 그대로 재사용하는 진짜 코드**다. 실소켓 전환 시 이 파일은 손대지 않고
// STOMP 클라이언트가 구독별로 아래 디스패처를 호출하도록 붙이기만 한다.
//
// 이벤트 이름·필드의 단일 소스는 백엔드 「최종(종합) 명세서」 = socket/types.ts(그 사본).
// 입력은 소켓에서 온 JSON이라 `{ type: string; data: unknown }`으로 받고 type으로 좁힌다 —
// 명세에 아직 없는 타입(BID-10 SETTLING 등)이 와도 크래시 없이 무시·로깅한다(§6-8).

import type { useLiveStore } from '@/stores/live'
import { capChat, MAX_EXTENSIONS, type ChatMessage } from '@/stores/live'
import type { RealtimeState } from './realtimeState'
import { toEpochMs } from '@/shared/api/types'
import type {
  TimeSyncData,
  AuctionStartedData,
  AuctionExtendedData,
  BidAcceptedData,
  AuctionEndedData,
  AuctionSettledData,
  AuctionNoSaleData,
  AuctionCanceledData,
  AuctionPausedData,
  AuctionResumedData,
  ChatMessageData,
  NoticeData,
  ViewerCountData,
  ModerationWarningData,
  ChatMutedData,
  QuestionAddedData,
  QuestionRemovedData,
} from './types'

type LiveStore = ReturnType<typeof useLiveStore>

/** 소켓에서 갓 파싱된 원본 메시지. data는 type이 정해지기 전까지 unknown이다. */
interface RawEvent {
  type: string
  data: unknown
}

/** vibe 피드는 최근 N개만 유지한다 — 화면이 길게 붙들지 않도록(디자인: 좌하단 연출) */
const VIBE_KEEP = 8
// 채팅 버퍼 상한(capChat/CHAT_KEEP)은 stores/live.ts가 소유·export한다 — sendChat 낙관 추가와 상한을 공유하기 위함.

// ─────────────────────────────────────────────────────────────
// 메인 토픽  /topic/auctions/{auctionId}
// ─────────────────────────────────────────────────────────────

/**
 * 서버 기준 마감 시각·시각 보정을 갱신한다 (BID-05).
 * serverOffset 계산에만 로컬 시계를 1회 쓴다 — 이것이 "동기화 지점"이고,
 * 이후 남은 시간은 endsAt + serverOffset로만 계산한다(자체 카운트 금지, 규칙 5).
 */
function handleTimeSync(store: LiveStore, data: TimeSyncData): void {
  const serverNow = toEpochMs(data.serverTime)
  if (serverNow !== null) store.serverOffset = serverNow - Date.now()
  store.endsAt = toEpochMs(data.endAt)
}

/** 판매자 수동 시작 (ROOM-05) — 대기방 전원 라이브 전환 트리거. 전환 라우팅은 구독자(대기방 화면)가 감지 */
function handleAuctionStarted(store: LiveStore, data: AuctionStartedData): void {
  store.auctionStatus = 'LIVE'
  store.endsAt = toEpochMs(data.endAt)
}

/** +5분 연장 (BID-03). 틱 이벤트는 없다 — endsAt만 갱신하고 카운트다운은 렌더러가 그린다 */
function handleAuctionExtended(store: LiveStore, data: AuctionExtendedData): void {
  store.endsAt = toEpochMs(data.endAt)
  store.extensionCount = data.extensionCount
  store.remainingExtensions = data.remainingExtensions
}

/**
 * 입찰 접수 브로드캐스트 (BID-01·02·04). 비크리 공개 범위는 이 세 필드뿐 —
 * 금액·입찰자·순위·최고가는 오지도 않고 표시하지도 않는다(규칙 6).
 */
function handleBidAccepted(store: LiveStore, data: BidAcceptedData): void {
  store.bidCount = data.bidCount
  store.participantCount = data.participantCount
  if (data.vibeMessage) store.vibeFeed = [...store.vibeFeed, data.vibeMessage].slice(-VIBE_KEEP)
}

/** 마감 (BID-07) — 신규 입찰·예측 차단 + 집계 시작. data.status가 없으면 'SETTLING'으로 둔다 */
function handleAuctionEnded(store: LiveStore, data: AuctionEndedData): void {
  store.auctionStatus = data.status ?? 'SETTLING'
}

/** 낙찰·정산 완료 (BID-07). 금액 표기·결과 화면은 FE1 result 소관 — 여기서는 상태만 기록 */
function handleAuctionSettled(store: LiveStore, _data: AuctionSettledData): void {
  store.auctionStatus = 'SETTLED'
}

/** 유찰 (BID-07) — 홀드 반환 안내. 사유 표시·라우팅은 FE1 nosale 소관 */
function handleAuctionNoSale(store: LiveStore, _data: AuctionNoSaleData): void {
  store.auctionStatus = 'NO_SALE'
}

/** 강제 종료 (BID-07·DEAL-09, 상태: 예정) — 오버레이·라우팅은 EP7에서 이 상태를 구독해 처리 */
function handleAuctionCanceled(store: LiveStore, _data: AuctionCanceledData): void {
  store.auctionStatus = 'CANCELED'
}

/** 판매자 연결 끊김 일시정지 (BID-05, 상태: 예정) */
function handleAuctionPaused(store: LiveStore, data: AuctionPausedData): void {
  store.auctionStatus = 'PAUSED'
  // 유예 마감 시각 — PausedOverlay가 서버 권위 카운트다운으로 쓴다(S15P11A704-410). 없으면 null(폴백 문구).
  store.pausedGraceEndAt = toEpochMs(data.graceEndAt)
}

/** 유예 내 재접속 (BID-05, 상태: 예정) — 변경된 마감 동기화 */
function handleAuctionResumed(store: LiveStore, data: AuctionResumedData): void {
  store.auctionStatus = 'LIVE'
  store.endsAt = toEpochMs(data.endAt)
  store.pausedGraceEndAt = null // 재개 — 유예 종료(S15P11A704-410)
}

/**
 * 메인 토픽 이벤트 라우팅. 명세에 없는 타입(BID-10 SETTLING 등)은 무시·로깅한다(§6-8).
 * PREDICTION_SETTLED는 정산 완료 "신호"라 스토어 상태를 바꾸지 않는다 — 분포는 PRED-02 REST 조회.
 */
export function dispatchAuctionTopic(store: LiveStore, event: RawEvent): void {
  switch (event.type) {
    case 'TIME_SYNC':
      return handleTimeSync(store, event.data as TimeSyncData)
    case 'AUCTION_STARTED':
      return handleAuctionStarted(store, event.data as AuctionStartedData)
    case 'AUCTION_EXTENDED':
      return handleAuctionExtended(store, event.data as AuctionExtendedData)
    case 'BID_ACCEPTED':
      return handleBidAccepted(store, event.data as BidAcceptedData)
    case 'AUCTION_ENDED':
      return handleAuctionEnded(store, event.data as AuctionEndedData)
    case 'AUCTION_SETTLED':
      return handleAuctionSettled(store, event.data as AuctionSettledData)
    case 'AUCTION_NO_SALE':
      return handleAuctionNoSale(store, event.data as AuctionNoSaleData)
    case 'AUCTION_CANCELED':
      return handleAuctionCanceled(store, event.data as AuctionCanceledData)
    case 'AUCTION_PAUSED':
      return handleAuctionPaused(store, event.data as AuctionPausedData)
    case 'AUCTION_RESUMED':
      return handleAuctionResumed(store, event.data as AuctionResumedData)
    case 'PREDICTION_SETTLED':
      return // 신호만 — 상태 변경 없음
    default:
      // BID-10 SETTLING 타입명 등 명세 미확정 이벤트. 확정 시 위 분기에 추가한다(socket/types.ts).
      console.warn('[live/socket] 미정의 메인 토픽 이벤트 무시:', event.type)
  }
}

// ─────────────────────────────────────────────────────────────
// 채팅 토픽  /topic/auctions/{auctionId}/chat
// ─────────────────────────────────────────────────────────────

/** CHAT_MESSAGE.data → 스토어 ChatMessage. 발신자 null(탈퇴)·서버가 가린 필드 목록을 그대로 넘긴다 */
// 과거 조회 REST(features/chat/history.ts, S15P11A704-379)도 같은 정규화를 쓴다 — 이력·소켓 응답 shape가 같다는 가정.
export function toChatMessage(data: ChatMessageData): ChatMessage {
  return {
    id: data.messageId,
    nickname: data.nickname,
    text: data.content,
    isQuestion: data.isQuestion,
    clientMessageId: data.clientMessageId,
    maskedFields: data.maskedFields,
    createdAt: data.createdAt,
  }
}

function handleChatMessage(store: LiveStore, data: ChatMessageData): void {
  // 내가 보낸 낙관 행의 에코는 버리지 않고 서버 값으로 교체(update-in-place)한다 —
  // 서버 messageId·createdAt·maskedFields로 승격해야 고정공지(NOTICE_*)·질문 큐 messageId 매칭,
  // 재접속 병합 정렬, 서버 마스킹된 content 반영이 성립한다(에코를 폐기하면 이 셋이 영영 소실됨).
  if (data.clientMessageId) {
    const idx = store.chat.findIndex((m) => m.clientMessageId === data.clientMessageId)
    if (idx !== -1) {
      const next = [...store.chat]
      next[idx] = toChatMessage(data)
      store.chat = next
      return
    }
  }
  // messageId(ULID)로 서버 중복 이벤트를 거른다 (명세 "클라이언트 처리 규칙", S15P11A704-416).
  // 재접속·경계 겹침으로 남이 보낸 같은 메시지가 재브로드캐스트돼도 두 번 쌓이지 않는다.
  // (낙관 행 id는 `opt-N`이라 서버 ULID와 겹치지 않아, 위 clientMessageId 교체 경로를 침범하지 않는다.)
  if (store.chat.some((m) => m.id === data.messageId)) return
  // 상한 적용은 capChat — 낙관 행(pending/failed)은 밀려나지 않게 예외 처리한다(S15P11A704-399).
  store.chat = capChat([...store.chat, toChatMessage(data)])
}
// 검열은 서버가 발신 시점에 끝내 content를 이미 가린 채 브로드캐스트한다(CHAT-03, 최종 명세 S15P11A704-413).
// 구 설계의 "나중 AI 판정을 메시지별로 갱신"(303) 문제는 폐기 — 발신 후 상태가 바뀌지 않으므로 messageId 기반
// 제자리 교체가 필요 없다. 개인 대상 경고·뮤트만 별도 채널(/user/queue/moderation, dispatchModeration)로 온다.

/** NOTICE_* — 고정 공지 등록·교체·해제 (CHAT-02). content가 비면 해제로 본다 */
function handleNotice(store: LiveStore, data: NoticeData): void {
  // content가 있으면 등록/교체, 없으면 해제. messageId는 소켓 BIGINT 직렬화 미확정 방어로
  // toChatMessage·applySnapshot과 동일하게 Number() 코어싱한다(null 보존) — 소켓/스냅샷 경로 간
  // 형 불일치("5"!==5)로 고정공지 id 매칭이 조용히 어긋나지 않게.
  const messageId = data.messageId === null ? null : Number(data.messageId)
  store.pinnedNotice = data.content ? { messageId, content: data.content } : null
}

/** 채팅 토픽 라우팅 — CHAT_MESSAGE 또는 NOTICE_* 프리픽스 */
export function dispatchChatTopic(store: LiveStore, event: RawEvent): void {
  if (event.type === 'CHAT_MESSAGE') {
    return handleChatMessage(store, event.data as ChatMessageData)
  }
  if (event.type.startsWith('NOTICE_')) {
    return handleNotice(store, event.data as NoticeData)
  }
  console.warn('[live/socket] 미정의 채팅 토픽 이벤트 무시:', event.type)
}

// ─────────────────────────────────────────────────────────────
// 시청자 수 토픽  /topic/auctions/{auctionId}/viewers  (LIVE-03)
// ─────────────────────────────────────────────────────────────

/** VIEWER_COUNT — 활성 STOMP 세션 수(고유 사용자 아님, 멀티탭이면 중복) */
export function handleViewerCount(store: LiveStore, data: ViewerCountData): void {
  store.viewerCount = data.viewerCount
}

// ─────────────────────────────────────────────────────────────
// 질문 큐 토픽  /topic/auctions/{auctionId}/questions  (CHAT-06)
// ─────────────────────────────────────────────────────────────

/** 질문 추가 — 콘솔 큐에 실시간 반영. questionId는 소켓이 Id(number)로 주므로 String()으로 정규화(REST ULID와 매칭). */
function handleQuestionAdded(store: LiveStore, data: QuestionAddedData): void {
  const questionId = String(data.questionId)
  // 재접속·에코로 같은 질문이 다시 와도 중복 추가하지 않는다(REST 시드와도 겹칠 수 있음).
  if (store.questions.some((q) => q.questionId === questionId)) return
  store.questions = [
    ...store.questions,
    { questionId, nickname: data.senderNickname ?? '(알 수 없음)', content: data.content },
  ]
}

// 콘솔 markAnswered가 낙관적으로 먼저 지운 질문 id — 뒤이어 올 서버 QUESTION_REMOVED 에코는 정상이라 경고에서 뺀다.
// (세션 스코프 Set — 답변한 질문 수만큼만 쌓이고 에코가 소비하며 지운다.)
const expectedQuestionRemovals = new Set<string>()

/** 콘솔이 답변 완료로 큐에서 먼저 지운 질문을 예약 등록 — 뒤이어 올 QUESTION_REMOVED 에코를 조용히 처리한다(리뷰 nit). */
export function expectQuestionRemoval(questionId: string): void {
  expectedQuestionRemovals.add(questionId)
}

/** 질문 제거 — 답변 완료(RESOLVED)·검열 FILTERED 등으로 큐에서 빠진다. */
function handleQuestionRemoved(store: LiveStore, data: QuestionRemovedData): void {
  const questionId = String(data.questionId)
  const next = store.questions.filter((q) => q.questionId !== questionId)
  if (next.length === store.questions.length) {
    // 이미 큐에 없음. 내가 답변완료로 낙관 제거한 것의 서버 에코면 정상이라 조용히 넘긴다.
    if (expectedQuestionRemovals.delete(questionId)) return
    // 그 외엔 소켓 questionId(Id/number)와 REST ULID의 형·값 불일치 가능성(S15P11A704-364 BE 확인 대기).
    // String() 정규화는 형만 맞출 뿐 값이 다르면 못 지운다 — 실 서버서 "왜 안 지워지지"를 바로 잡게 신호를 남긴다(리뷰 2).
    console.warn(
      '[live/socket] QUESTION_REMOVED가 큐에서 일치 항목을 못 찾음(questionId 정합 확인):',
      questionId,
    )
    return
  }
  expectedQuestionRemovals.delete(questionId) // 실제로 지웠으면 예약도 정리
  store.questions = next
}

/** 질문 큐 토픽 라우팅 (CHAT-06). 콘솔 큐 UI는 FE1이 store.questions를 읽어 그린다. */
export function dispatchQuestionTopic(store: LiveStore, event: RawEvent): void {
  if (event.type === 'QUESTION_ADDED') {
    return handleQuestionAdded(store, event.data as QuestionAddedData)
  }
  if (event.type === 'QUESTION_REMOVED') {
    return handleQuestionRemoved(store, event.data as QuestionRemovedData)
  }
  console.warn('[live/socket] 미정의 질문 토픽 이벤트 무시:', event.type)
}

// ─────────────────────────────────────────────────────────────
// 개인 큐  /user/queue/moderation  (AI-05)
// ─────────────────────────────────────────────────────────────

/**
 * 검열 개인 통지. CHAT_MUTED는 입력을 잠그고, 해제 시각은 **서버값 기준으로 표시**한다(자체 계산 금지, 규칙 5).
 * MODERATION_WARNING은 경고 배너용이라 스토어 상태를 바꾸지 않고 호출부(ChatPanel)가 토스트/배너로 띄운다.
 */
export function dispatchModeration(store: LiveStore, event: RawEvent): void {
  if (event.type === 'CHAT_MUTED') {
    const data = event.data as ChatMutedData
    // /user/queue/moderation은 개인 큐라 구독 중인 방과 무관하게 온다(방 이동 직후 지연 도착·다중 탭 등).
    // 다른 방의 뮤트가 지금 보는 방 채팅을 잠그지 않도록 auctionId를 현재 roomId와 대조해 다르면 무시한다(414 리뷰).
    if (store.roomId !== null && data.auctionId !== store.roomId) return
    store.muted = true
    store.mutedUntil = toEpochMs(data.mutedUntil)
    return
  }
  if (event.type === 'MODERATION_WARNING') {
    // 개인 검열 경고(AI-05) — 발신자에게만 일시 배너로 알린다(ChatPanel). 입력을 잠그지는 않는다(그건 CHAT_MUTED).
    // id를 증가시켜 같은 사유가 연달아 와도 값이 바뀌어 화면이 다시 뜨게 한다(S15P11A704-356).
    const data = event.data as ModerationWarningData
    store.moderationWarning = {
      id: (store.moderationWarning?.id ?? 0) + 1,
      reason: data.reason,
      // 최종 명세(414): message가 사용자 표시 문구다. 그대로 담고, 표시/폴백 분기는 ChatPanel이 한다.
      message: data.message,
      // messageId(ULID 문자열, 416)는 지금 표시엔 안 쓰지만 버리지 않고 담는다(향후 대상 메시지 강조 등).
      messageId: data.messageId,
    }
    return
  }
  console.warn('[live/socket] 미정의 검열 이벤트 무시:', event.type)
}

// ─────────────────────────────────────────────────────────────
// 재접속 스냅샷 (WS-03)  GET /api/v1/auctions/{id}/realtime-state
// ─────────────────────────────────────────────────────────────

/**
 * 서버 권위 스냅샷으로 스토어를 복원한다. 재접속 시 버퍼 재생 절차의 마지막 단계이며,
 * serverOffset은 TIME_SYNC가 소유하므로 여기서 건드리지 않는다(스냅샷엔 serverTime이 없다).
 */
export function applySnapshot(store: LiveStore, snapshot: RealtimeState): void {
  store.stateVersion = snapshot.stateVersion
  store.auctionStatus = snapshot.auctionStatus
  store.endsAt = toEpochMs(snapshot.endAt)
  store.extensionCount = snapshot.extendCount
  // 남은 연장 횟수 정합 — 스냅샷은 사용 횟수(extendCount)만 주므로 상한(MAX_EXTENSIONS)에서 유도한다.
  // AUCTION_EXTENDED는 remainingExtensions를 직접 싣지만(handleAuctionExtended) 스냅샷엔 없어, 재접속 시
  // remainingExtensions가 null로 남던 갭을 메운다(S15P11A704-301). extendCount>상한이어도 0으로 클램프.
  store.remainingExtensions = Math.max(0, MAX_EXTENSIONS - snapshot.extendCount)
  store.bidCount = snapshot.bidCount
  store.participantCount = snapshot.bidParticipantCount
  store.viewerCount = snapshot.viewerCount
  store.myBid = snapshot.myBidAmount
  // 배타 잠금(규칙 7) 복원 근거 — S15P11A704-201에서 store.myParticipationType으로 이관됨
  store.myParticipationType = snapshot.myParticipationType
  // 스냅샷 PinnedNotice.messageId는 string, 스토어(소켓 기준)는 number|null이라 변환한다(201 리뷰 — 형 불일치)
  store.pinnedNotice = snapshot.pinnedNotice
    ? { messageId: Number(snapshot.pinnedNotice.messageId), content: snapshot.pinnedNotice.content }
    : null
  store.muted = snapshot.amIMuted
  // mutedUntil 정합 — muted와 어긋나지 않게 함께 복원한다(S15P11A704-301).
  // 뮤트 아니면 null로 정리(이전 방/세션의 잔존값이 남지 않게). 뮤트면 스냅샷의 해제 시각을 쓰되,
  // 없으면(FE 가정 필드 미제공) null → ChatPanel이 "일시 제한" 폴백 문구로 표시(규칙 5 — 시각 자체 계산 금지).
  store.mutedUntil = snapshot.amIMuted ? toEpochMs(snapshot.mutedUntil ?? null) : null
}
