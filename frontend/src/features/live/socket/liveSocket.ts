// STOMP 클라이언트 연결 계층 (S15P11A704-207) — WS-01·02·04.
//
// @stomp/stompjs Client를 감싸, 방 입장 시 토픽을 구독하고 수신 메시지를 실 핸들러(handlers.ts, 202)로 흘린다.
// 목 드라이버(liveFeed·waitingRoom)를 대체하는 실 연결이며, 아직 WS 서버가 없어 실제 연결은 WS URL이
// 열린 실 모드에서만 성립한다(목 모드에선 store.connect가 호출되지 않아 이 모듈이 로드조차 되지 않는다).
//
// 범위: 연결·Bearer 인증(WS-01)·heart-beat·자동 재연결·토픽 구독→핸들러 라우팅(WS-02)·채팅 SEND·
//       AUTH_EXPIRED 재인증(WS-01)·에러 큐(WS-04). 연결/재연결 시 스냅샷 1회 복원(WS-03 최소).
// 후속(S15P11A704-300 인접): WS-03 재접속 버퍼 재생(receipt 버퍼링 + stateVersion 정합), 질문 큐 구독.

import { Client, type IMessage, type StompHeaders } from '@stomp/stompjs'
import { API_BASE_URL, refreshAccessToken } from '@/shared/api/http'
import { getAccessToken } from '@/shared/api/authToken'
import { fetchRealtimeState } from '@/features/bid/realtimeState'
import type { useLiveStore } from '@/stores/live'
import type { ChatSendPayload, ViewerCountData } from './types'
import {
  applySnapshot,
  dispatchAuctionTopic,
  dispatchChatTopic,
  dispatchModeration,
  handleViewerCount,
} from './handlers'

type LiveStore = ReturnType<typeof useLiveStore>

interface RawEvent {
  type: string
  data: unknown
}

/** 한 번에 하나의 라이브 연결만 유지한다(방 전환 시 이전 연결을 끊고 새로 연다) */
let active: { client: Client; roomId: number } | null = null

/** 명세 WS-01: CONNECT /ws. API_BASE_URL 오리진 + /ws로 브로커 URL을 만든다(http→ws, https→wss) */
function resolveBrokerUrl(): string {
  const base = new URL(API_BASE_URL, globalThis.location?.origin ?? 'http://localhost:8080')
  const wsProtocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${wsProtocol}//${base.host}/ws`
}

function bearerHeaders(): StompHeaders {
  const token = getAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/** {type,data} JSON 파싱 — 손상 메시지는 연결을 죽이지 않고 삼킨 뒤 로깅한다 */
function parse(message: IMessage): RawEvent | null {
  try {
    const parsed = JSON.parse(message.body) as RawEvent
    return parsed && typeof parsed.type === 'string' ? parsed : null
  } catch {
    console.warn('[live/socket] JSON 파싱 실패:', message.body?.slice(0, 120))
    return null
  }
}

/** WS-04 에러 큐. AUTH_EXPIRED면 토큰 재발급 후 /app/auth/renew (수신 유지·발신 재개, WS-01) */
function handleWsError(event: RawEvent): void {
  const code = (event.data as { code?: string })?.code ?? event.type
  if (code === 'AUTH_EXPIRED') {
    void reauth()
    return
  }
  console.warn('[live/socket] WS 에러:', code)
}

async function reauth(): Promise<void> {
  try {
    const token = await refreshAccessToken()
    if (!active) return
    // 다음 (재)연결에 실릴 헤더도 갱신하고, 현재 세션엔 renew를 SEND해 발신을 재개시킨다
    active.client.connectHeaders = { Authorization: `Bearer ${token}` }
    active.client.publish({
      destination: '/app/auth/renew',
      body: JSON.stringify({ accessToken: token }),
    })
  } catch {
    console.warn('[live/socket] 재인증 실패 — 재로그인이 필요합니다')
  }
}

/**
 * 방 입장 — 연결하고 토픽을 구독한다. 이전 연결이 있으면 먼저 끊는다(방 전환).
 * onConnect는 최초 연결과 자동 재연결마다 실행되므로, 재연결 시 재구독 + 스냅샷 재복원이 함께 일어난다.
 */
export function connectLiveSocket(store: LiveStore, roomId: number): void {
  disconnectLiveSocket()

  const client = new Client({
    brokerURL: resolveBrokerUrl(),
    connectHeaders: bearerHeaders(),
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    reconnectDelay: 5_000, // 자동 재연결(WS-01)
  })
  active = { client, roomId }

  client.onConnect = () => {
    store.connectionStatus = 'connected'
    const base = `/topic/auctions/${roomId}`

    client.subscribe(base, (m) => {
      const e = parse(m)
      if (e) dispatchAuctionTopic(store, e)
    })
    client.subscribe(`${base}/chat`, (m) => {
      const e = parse(m)
      if (e) dispatchChatTopic(store, e)
    })
    client.subscribe(`${base}/viewers`, (m) => {
      const e = parse(m)
      if (e?.type === 'VIEWER_COUNT') handleViewerCount(store, e.data as ViewerCountData)
    })
    client.subscribe('/user/queue/moderation', (m) => {
      const e = parse(m)
      if (e) dispatchModeration(store, e)
    })
    client.subscribe('/user/queue/errors', (m) => {
      const e = parse(m)
      if (e) handleWsError(e)
    })

    // WS-03(최소) — 연결/재연결 시 서버 권위 스냅샷으로 1회 복원. 버퍼 재생은 후속.
    void fetchRealtimeState(roomId)
      .then((snapshot) => applySnapshot(store, snapshot))
      .catch(() => {})
  }
  client.onWebSocketClose = () => {
    store.connectionStatus = 'reconnecting'
  }
  client.onStompError = (frame) => {
    console.warn('[live/socket] STOMP 오류:', frame.headers['message'])
  }

  store.connectionStatus = 'connecting'
  client.activate()
}

/** 퇴장 — 연결을 끊고 정리한다(구독은 deactivate가 함께 정리) */
export function disconnectLiveSocket(): void {
  if (!active) return
  void active.client.deactivate()
  active = null
}

/** 채팅 SEND (CHAT-01·06). 미연결(목 모드)이면 무동작 — 낙관 반영만 남는다 */
export function publishChat(payload: ChatSendPayload): void {
  if (!active) return
  active.client.publish({
    destination: `/app/auctions/${active.roomId}/chat`,
    body: JSON.stringify(payload),
  })
}
