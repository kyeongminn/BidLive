// LIVE-01·02 미디어 세션 토큰 (S15P11A704-209) — OpenVidu 발행/수신 토큰 발급 + 방송 종료.
//
// 명세: 「스트리밍 방 세션 생성 및 발행 토큰 발급」(LIVE-01, Seller)
//       「스트리밍 시청 토큰 발급」(LIVE-01, User) · 「라이브 스트리밍 방송 종료」(LIVE-02, Seller).
//
// ⚠️ 경로 리소스명 주의: 미디어는 `/rooms/{roomId}/live/*` 다 —
//    입찰(`/auctions/{id}`)·방 CRUD(`/auction-rooms/{id}`)와 리소스명이 다르므로 섞지 않는다.
// ⚠️ 응답 필드는 명세에 상세가 없어 OpenVidu 연결 토큰(클라 SDK가 세션 연결에 쓰는 `token`) 기준
//    **FE 가정**이다 — BE가 세션 URL 등 추가 필드를 확정하면 이 타입만 고친다.
//
// 이 모듈의 범위는 **토큰 발급·세션 종료까지**다. 실제 OpenVidu SDK 연결·스트림 바인딩(#video 슬롯)은
// 후속(시청자 수신 뷰·송출 프리뷰) 티켓이 이 토큰을 받아 수행한다.

import { http } from '@/shared/api/http'
import { isMockApi, mockDelay } from '@/shared/api/mock'

/** OpenVidu 미디어 세션 토큰. `token`은 클라 SDK가 세션 연결에 쓰는 값(FE 가정, BE 확정 대기) */
export interface LiveMediaToken {
  token: string
}

/** 미디어 경로 베이스 — `/api/v1` 기준 상대경로(shared/api 규약과 동일, `/v1` 프리픽스 없음) */
const liveBasePath = (roomId: number): string => `/rooms/${roomId}/live`

/** LIVE-01 판매자 발행 토큰 (Seller) — 방송 시작 시 OpenVidu 세션·송출 토큰을 발급받는다 */
export async function issuePublisherToken(roomId: number): Promise<LiveMediaToken> {
  if (isMockApi()) {
    await mockDelay(300)
    return { token: `mock-publisher-token-${roomId}` }
  }
  const { data } = await http.post<LiveMediaToken>(`${liveBasePath(roomId)}/publisher`)
  return data
}

/** LIVE-01 시청자 수신 토큰 (User) — 입장 시 영상 수신용 토큰을 발급받는다 */
export async function issueSubscriberToken(roomId: number): Promise<LiveMediaToken> {
  if (isMockApi()) {
    await mockDelay(300)
    return { token: `mock-subscriber-token-${roomId}` }
  }
  const { data } = await http.post<LiveMediaToken>(`${liveBasePath(roomId)}/subscriber`)
  return data
}

/** LIVE-02 방송 종료 (Seller) — 미디어 세션·방 상태를 정리한다 */
export async function endLiveStream(roomId: number): Promise<void> {
  if (isMockApi()) {
    await mockDelay(200)
    return
  }
  await http.post<void>(`${liveBasePath(roomId)}/end`)
}

// LIVE-06 낙찰 스냅샷은 FE가 올리지 않는다 — BE 명세(POST /rooms/{roomId}/live/snapshot, body `{ dealId }`)상
// **서버가 OpenVidu에서 직접 프레임을 캡처·S3 저장**하는 내부 흐름이다(S15P11A704-369). 214에서 FE가 canvas로 캡처해
// multipart 업로드하던 uploadLiveSnapshot·snapshot.ts는 명세와 반대라 제거했다. FE는 이 엔드포인트를 호출하지 않는다.
