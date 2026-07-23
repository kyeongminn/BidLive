import { defineStore } from 'pinia'
import type { PinnedNotice } from '@/features/bid/realtimeState'

// 오너: FE2 — 소켓(STOMP) 이벤트로 갱신되는 라이브 상태.
//
// state 모양은 FE1·FE2 합의(docs/03-역할-경계-합의.md §3)를 단일 소스로 한다.
// §3에 명시된 필드(bidStatus·bidRejectReason·bidCount·participantCount)를 반영했고,
// 나머지는 WS-03 스냅샷(features/bid/realtimeState.ts RealtimeState)·소켓 이벤트(socket/types.ts)가
// 실어 오는 값을 담는 자리다. FE1 화면(입찰·예측 패널·타이머·결과)도 이 스토어를 구독하므로
// **state·action 시그니처 변경은 반드시 상호 공유 후 진행한다(AGENTS.md 규칙 4).**
//
// connect/disconnect/sendChat/placeBid 액션은 STOMP 클라이언트 태스크에서 붙인다(docs/03 §3·§8 3주차).
// 이 스토어는 그때까지 "핸들러(features/live/socket/handlers.ts)가 갱신하는 데이터 홀더"로 동작한다.

/** 소켓 연결 상태 (WS-01) */
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'closed'

/** 내 입찰 결과 상태 (docs/03 §3). ⚠️ 명세상 개인 결과는 BID-06 REST 201로 오므로(§6-9) 경로는 FE1과 재합의 대상 */
export type BidStatus = 'idle' | 'pending' | 'accepted' | 'rejected'

/**
 * 채팅 메시지 (CHAT-01). 소켓 `CHAT_MESSAGE.data`를 화면용으로 정규화한 모양이다(socket/types.ts).
 * 발신자는 탈퇴 회원이면 null이라 렌더러가 반드시 null을 처리한다.
 */
export interface ChatMessage {
  /** chat_message PK (messageId) */
  id: number
  /** 발신자 닉네임 — 탈퇴 회원이면 null */
  nickname: string | null
  text: string
  /** CHAT-06 질문 채팅 여부 */
  isQuestion: boolean
  /** 멱등 처리용 — 내가 보낸 메시지가 브로드캐스트로 돌아온 것을 걸러낸다 */
  clientMessageId: string | null
  /** 검열 상태 — 가림 처리 조건(AI-05) */
  moderationStatus: string | null
}

export const useLiveStore = defineStore('live', {
  state: () => ({
    // ── 연결·방 ──
    roomId: null as number | null,
    connectionStatus: 'idle' as ConnectionStatus,
    /** WS-03 단조 증가 버전 — 이벤트 역전·누락 판정용 */
    stateVersion: 0,

    // ── 경매 상태·타이머 (BID-05) ──
    /** 경매 상태 문자열. 값 목록은 명세 미확정(예: OPEN/SETTLING/SETTLED/NO_SALE) */
    auctionStatus: 'WAITING',
    endsAt: null as number | null, // 서버 권위 마감 시각 (epoch ms, BID-05)
    serverOffset: 0, // 서버-클라이언트 시각 보정값 (TIME_SYNC로만 갱신)
    extensionCount: 0, // 판매자 연장 횟수 (최대 3회, BID-03)
    remainingExtensions: null as number | null, // 남은 연장 횟수

    // ── 비크리 공개 집계 (규칙 6 — 공개 허용값은 이 둘뿐) ──
    bidCount: 0, // 누적 입찰 건수
    participantCount: 0, // 입찰한 고유 참여자 수
    viewerCount: null as number | null, // LIVE-03 활성 STOMP 세션 수 (멀티탭 중복)

    // ── 내 입찰 (BID-06) ──
    myBid: null as number | null, // 비크리 — 내 입찰가만 보임
    bidStatus: 'idle' as BidStatus,
    bidRejectReason: null as string | null,

    // ── Vibe (BID-04) ──
    vibeFeed: [] as string[], // "누군가 베팅 중...🔥" 최근 것만 유지

    // ── 채팅 (CHAT) ──
    chat: [] as ChatMessage[],
    pinnedNotice: null as PinnedNotice | null, // CHAT-02 고정 공지
    muted: false, // AI-05 CHAT_MUTED
    mutedUntil: null as number | null, // 제한 해제 시각 (서버값 기준 표시, epoch ms)
  }),
})
