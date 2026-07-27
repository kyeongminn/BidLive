# FE2 실 연동 검증 체크리스트 (S15P11A704-352)

OpenVidu 미디어 서버·실 WS(STOMP) 서버가 붙은 뒤, FE2가 구현한 경로를 실측으로 검증한다.
지금까지는 서버가 없어 **흐름·타입·빌드 기준으로만** 확인했다 — 아래는 그 미검증 지점을 실행 가능한 체크리스트로 정리한 것이다.

- 실행 조건: `VITE_API_MOCK=false` + 실 API/미디어/WS 서버 기동.
- ⚠️ **§2·§4는 추가 선행 필요** — 콘솔(`ConsoleView`)은 구현 완료(70~72, !39 머지)이나 그 안에 `PublisherPreview` **슬롯이 아직 없다**(**S15P11A704-343** — import해 ④ 영역에 배치하는 배선만 남음). 서버가 준비돼도 이 배선 전엔 §2·§4의 8개 항목을 실행할 수 없다(프리뷰 블록이 화면에 안 꽂혀 있고, `useAuctionSnapshot` 트리거도 `PublisherPreview` setup에서만 돌기 때문).
- 각 항목: **[ ] 확인** / 기대 동작 / 관련 파일·티켓. `⚠️ FE 가정`은 실측으로 확정하거나 BE와 맞춰야 하는 계약이다.
- 어긋나면 이 파일에 결과를 적고 개별 티켓으로 분리한다.

---

## 1. 미디어 — 시청자 수신 (LIVE-01, S15P11A704-209·210)

`features/live/media/LiveStage.vue`, `features/live/media/api.ts`

- [ ] 시청자 입장 시 `POST /rooms/{id}/live/subscriber`로 토큰 발급 → OpenVidu 세션 연결 → 판매자 스트림이 `<video>`에 바인딩되고 스테이지를 100% 채운다.
- [ ] 판매자 미송출 상태에서 입장 → "판매자가 아직 송출을 시작하지 않았어요" 오버레이, 송출 시작 시 자동으로 영상 표시.
- [ ] 토큰 만료/연결 실패 → "영상 연결에 실패했어요" + 다시 시도 버튼 동작.
- [ ] 방 전환(`roomId` 변경) 시 이전 세션 정리 후 재연결(세션 누수 없음).
- ⚠️ FE 가정: **미디어 토큰 응답 형태** — 현재 `{ token }`만 사용(209). BE가 세션 URL 등 추가 필드를 주면 `LiveMediaToken` 조정.

## 2. 미디어 — 판매자 송출 프리뷰 (LIVE-01·02, S15P11A704-211)

`features/live/media/PublisherPreview.vue`

> ⛔ **선행: S15P11A704-343** — `PublisherPreview`가 콘솔(FE1)에 슬롯되기 전엔 아래 전부(프리뷰 표시·장치 토글·트랙 해제 포함) 실행 불가. 서버 준비만으로는 안 됨.

- [ ] 콘솔에서 로컬 카메라 프리뷰 표시(`getUserMedia`), 카메라/마이크 토글 동작.
- [ ] 권한 거부 → 플레이스홀더 + 다시 시도, 허용 후 복구.
- [ ] 언마운트 시 트랙 해제(카메라 LED 꺼짐 — 장치 점유 안 남음).
- [ ] `POST /rooms/{id}/live/publisher` 발급 토큰으로 실제 방송(session.publish) 연동은 콘솔(FE1) 배선 후 검증. (프리뷰≠실송출)

## 3. 미디어 — 네트워크 대응 (LIVE-04, S15P11A704-213)

`features/live/media/LiveStage.vue`

- [ ] 회선 일시 끊김 → `reconnecting` 배지("재연결 중") + 마지막 프레임 유지, 복구 시 자동 재개.
- [ ] 자동 재연결 최종 실패(`sessionDisconnected` `networkDisconnect`) → 에러 상태.
- [ ] 프레임 없는 상태에서 재연결 → 검은 화면 대신 오버레이 유지.
- ℹ️ 네트워크 **품질 배지는 없다** — OpenVidu를 CE로 확정(S15P11A704-339)해 PRO·ENTERPRISE 전용 `networkQualityLevelChanged` 경로를 제거했다(S15P11A704-359). 대역폭 대응은 WebRTC/SFU 자동 조절에 맡긴다. 이 절 검증 대상은 위 재연결 경로뿐이다.
- [ ] 미디어 끊김이 상태 채널(입찰·타이머)에 영향 없음(채널 분리).

## 4. 미디어 — 낙찰 스냅샷 트리거 (LIVE-06, S15P11A704-214)

`features/live/media/snapshot.ts`, `PublisherPreview.vue`

> ⛔ **선행: S15P11A704-343** — 트리거(`useAuctionSnapshot`)가 `PublisherPreview` setup에서만 호출되므로, 콘솔 배선 전엔 아래 전부 실행 불가.

- [ ] 낙찰 확정(`auctionStatus` → `SETTLED`) 순간 판매자 송출 프레임 1회 캡처 → `POST /rooms/{id}/live/snapshot` 업로드.
- [ ] 카메라 OFF 상태로 낙찰 → 캡처 건너뜀(검은 이미지 안 올라감).
- [ ] 정산 후 콘솔 재진입(WAITING→스냅샷 SETTLED) → 캡처 안 함(낙찰의 순간만).
- [ ] 같은 방 재마운트 → 중복 업로드 없음(방당 1회).
- ⚠️ FE 가정: **업로드 본문 형태** — `multipart/form-data`(필드 `image`)로 전송 중. BE가 base64 JSON 등 확정 시 `uploadLiveSnapshot` 조정.

## 5. 소켓 — STOMP 연결 계층 (WS-01·02·04, S15P11A704-207)

`features/live/socket/liveSocket.ts`

- [ ] `CONNECT /ws` Bearer 인증으로 연결, heartbeat 유지.
- [ ] 토픽 구독 → 이벤트가 실 핸들러로 라우팅(입찰 건수·타이머·상태 전이·시청자 수·채팅 갱신).
- [ ] 연결 끊김 → 자동 재연결(`reconnectDelay`), 재연결 시 최신 토큰으로 CONNECT.
- [ ] `AUTH_EXPIRED`(에러 큐) → 토큰 재발급 후 `/app/auth/renew`로 발신 재개.
- [ ] 방 전환/퇴장 시 연결 정리(누수·재연결 루프 없음).

## 6. 소켓 — 재접속 재생 절차 (WS-03, S15P11A704-228·301)

`features/live/socket/liveSocket.ts`, `snapshotReplay.ts`, `realtimeState.ts`, `handlers.applySnapshot`

- [ ] 메인 토픽 SUBSCRIBE에 receipt → RECEIPT 수신 전 이벤트 버퍼링 → 스냅샷 반영 → 재생.
- ⚠️ **RECEIPT 지원 여부** — 브로커가 RECEIPT를 안 주면(예: Spring 내장 심플 브로커) 3초 폴백(`RECEIPT_TIMEOUT_MS`)으로 재생 시작. 실 브로커에서 RECEIPT 왕복 실측 후 타임아웃 튜닝.
- ⚠️ **stateVersion** — 이벤트에 stateVersion이 실리는지 확인(S15P11A704-221). 실리면 `planReplay`의 폐기·오름차순·불연속 재조회가 실동작(현재는 무버전 → 도착 순서 재생).
- [ ] 재접속 시 `remainingExtensions`(상한에서 유도)·`mutedUntil`(정합) 복원. ⚠️ 스냅샷에 두 필드 추가되면 유도/폴백 제거(S15P11A704-350).
- [ ] `myParticipationType`·`myBid`·`pinnedNotice`·`amIMuted` 복원.

## 7. 소켓 — 대기방 채팅 실 연결 (ROOM-07/CHAT-01, S15P11A704-270)

`stores/live.ts connectWaitingRoom`, `features/room/WaitingRoomView.vue`

- [ ] 대기방 입장 → 실 STOMP 연결로 채팅 송/수신 동작(낙관 반영 + 에코 멱등 교체).
- [ ] `AUCTION_STARTED` 수신 → `auctionStatus='LIVE'` → 토스트 후 라이브로 전환.
- [ ] 방 A→B 전환 시 지연 `$reset()`이 B를 지우지 않음(S15P11A704-347 가드).
- [ ] 대기방→라이브 전환/이탈 시 STOMP 연결 정리(누수 없음). LiveView 실 연결 인계는 S15P11A704-299.

## 8. 채팅·검열 (CHAT, AI-05, S15P11A704-204·205·303)

`features/chat/ChatPanel.vue`, `handlers.ts`

- [ ] 채팅 전송 → `/app/auctions/{id}/chat` SEND, 브로드캐스트 에코가 `clientMessageId`로 멱등 교체(중복 없음).
- [ ] 질문 채팅(`isQuestion`) 강조·질문 큐 반영.
- [ ] `CHAT_MUTED`(개인 큐) → 입력 잠금 + 해제 시각(서버값) 표시. `MODERATION_WARNING` → 배너.
- [ ] `BLOCKED` 메시지 가림 표시.
- ⚠️ **FLAGGED 브로드캐스트 여부**(S15P11A704-349) — 피드에 FLAGGED가 실리지 않으면 "검토 중" 분기는 미발화(무해). BE2 확인 후 분기 처리 결정.

## 9. 브라우저 — 카카오 로그인 bfcache (S15P11A704-302)

`features/auth/useKakaoAuth.ts`

- [ ] 실기기(특히 iOS Safari 등 bfcache 적극 브라우저)에서 카카오 로그인 버튼 클릭 → 인증 페이지 → **뒤로가기** → 버튼이 다시 활성(영구 잠김 없음).

---

## 검증 중 함께 확정되는 FE 가정 (BE 계약)

| 항목 | 티켓 |
| --- | --- |
| 미디어 토큰 응답 형태 | 209 |
| 낙찰 스냅샷 업로드 본문(multipart vs base64) | 214 |
| 이벤트 stateVersion 포함 여부 | 221 |
| 스냅샷에 remainingExtensions·mutedUntil 포함 | 350 / 301 |
| 채팅 FLAGGED 브로드캐스트·나중판정 전파 | 349 |
