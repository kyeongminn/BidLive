# FE2 실 연동 검증 체크리스트 (S15P11A704-352)

OpenVidu 미디어 서버·실 WS(STOMP) 서버가 붙은 뒤, FE2가 구현한 경로를 실측으로 검증한다.
지금까지는 서버가 없어 **흐름·타입·빌드 기준으로만** 확인했다 — 아래는 그 미검증 지점을 실행 가능한 체크리스트로 정리한 것이다.

- 실행 조건: `VITE_API_MOCK=false` + 실 API/미디어/WS 서버 기동.
- ℹ️ **§2 선행은 해소됐다** — 콘솔 배선(S15P11A704-343, !65 — `BroadcastSlot.vue`가 `PublisherPreview`를 마운트)과 실 송출(S15P11A704-363 — `session.publish`)이 머지됐다. 서버만 준비되면 §2를 그대로 실행할 수 있다. **§4(낙찰 스냅샷)는 서버 캡처로 확정돼 FE 검증 항목이 없어졌다(S15P11A704-369)** — §4 참조.
- 각 항목: **[ ] 확인** / 기대 동작 / 관련 파일·티켓. `⚠️ FE 가정`은 실측으로 확정하거나 BE와 맞춰야 하는 계약이다.
- 어긋나면 이 파일에 결과를 적고 개별 티켓으로 분리한다.

---

## 1. 미디어 — 시청자 수신 (LIVE-01, S15P11A704-209·210)

`features/live/media/LiveStage.vue`, `features/live/media/api.ts`

- [ ] 시청자 입장 시 `POST /rooms/{id}/live/subscriber`로 토큰 발급 → OpenVidu 세션 연결 → 판매자 스트림이 `<video>`에 바인딩되고 스테이지를 100% 채운다.
- [ ] 판매자 미송출 상태에서 입장 → "판매자가 아직 송출을 시작하지 않았어요" 오버레이, 송출 시작 시 자동으로 영상 표시.
- [ ] 보던 중 판매자가 송출을 멈춤(unpublish·이탈) → "판매자 송출이 중단됐어요 — 다시 시작되면 이어서 보여드려요"로 **송출 전과 다른 문구**가 뜨고(S15P11A704-426), 재송출 시 자동 복귀. 내 회선 끊김(networkDisconnect)은 이 문구가 아니라 §3의 재연결 배지로 가야 한다.
- [ ] 토큰 만료/연결 실패 → "영상 연결에 실패했어요" + 다시 시도 버튼 동작.
- [ ] 방 전환(`roomId` 변경) 시 이전 세션 정리 후 재연결(세션 누수 없음).
- [ ] **iPhone Safari 전체화면**(S15P11A704-441) — 전체화면 버튼(우하단 hover 클러스터)이 보이고, 누르면 네이티브 영상 플레이어로 들어간다(스테이지가 아니라 `<video>`가 대상이라 타이머·입찰 패널·컨트롤이 사라지는 것이 의도된 동작). 「완료」로 복귀. iPadOS·데스크톱은 표준 경로라 스테이지 전체가 들어간다 — 둘을 혼동하지 말 것.
- **우하단 hover 클러스터**(S15P11A704-464) — 아래 넷은 **실기기·실화면에서만 드러난다.** 단위 테스트는 클래스만 잠근다.
  - [ ] 데스크톱: 스테이지에 마우스를 올리면 컨트롤이 prodbar 위로 나타나고, **포인터를 prodbar를 지나 버튼까지 끌고 가도 사라지지 않는다**(hover 소스가 프레임 `group/stage`라 유지돼야 한다). 눌러서 음소거·전체화면이 실제로 동작하는지까지 본다 — 보이지만 안 눌리면 z 경쟁에서 진 것이다 — 컨트롤 z(`z-[7]`)가 prodbar(`z-[6]`)보다 **높아야** 한다.
  - [ ] **prodbar 타이틀과 가로로 겹치지 않는지 실측** — 컨트롤 최종 위치는 하단 78px, prodbar 본문은 하단 16~55px이라 계산상 안 겹치지만 긴 상품명·2줄 처리에서 달라질 수 있다. 겹치면 프레임 조정이 필요하므로 FE1 별건으로 분리한다.
  - [ ] **키보드만으로 도달** — Tab으로 음소거 버튼에 포커스가 가는 순간 클러스터가 드러나고, Enter/Space로 동작한다. 안 드러나면 `focus-within`이 죽은 것이다.
  - [ ] **터치·iPad** — 아이폰과 **iPad 가로(1024px 이상)** 둘 다에서 컨트롤이 처음부터 보인다. iPad 가로가 핵심 케이스다(폭은 데스크톱, hover는 없음). 안 보이면 숨김 조건이 hover 축을 벗어난 것이다.
  - [ ] **모바일 세로(360~375px) + 재연결 중** — 컨트롤이 재연결 배지 행까지 올라온다(!180 리뷰 1). 스테이지가 `aspect-video`라 375px 폭에서 높이 197px뿐이어서, 배지(위에서 64~94px)와 컨트롤(위에서 87~119px)이 **375px에서 7px·360px에서 15px 겹친다**(390px 이상은 0px). `z-[7]`이라 컨트롤이 배지를 덮는다 — 문구가 실제로 읽히는지 본다.
  - [ ] **Vibe 칩과 같은 하단 띠** — 칩(`VibeOverlay`, 아래에서 96~126px)과 컨트롤(78~110px)이 **96~110px 구간에서 겹친다**(!180 리뷰 2). 칩이 `pointer-events-none`·`z-[5]`라 클릭은 안 막히고 컨트롤이 위로 덮는다 — 겹쳐 보이는 정도만 확인한다. 긴 닉네임+금액이면 가로도 만난다.
- ℹ️ 스테이지 상단은 비었다 — 재연결 배지를 중앙으로 되돌렸다(464). 타이머 칩(FE1, 상단 중앙)과 **행이 다른지** 함께 본다.
- ℹ️ 위 두 겹침은 **데스크톱에서는 0px**이고 계산으로 재현했다. 옮길지는 실기기를 보고 정한다 → 후속 티켓 468.
- ⚠️ FE 가정: **미디어 토큰 응답 형태** — 현재 `{ token }`만 사용(209). BE가 세션 URL 등 추가 필드를 주면 `LiveMediaToken` 조정.

## 2. 미디어 — 판매자 송출 프리뷰·실 송출 (LIVE-01·02, S15P11A704-211·363)

`features/live/media/PublisherPreview.vue`, `features/console/BroadcastSlot.vue`

- [ ] 콘솔에서 로컬 카메라 프리뷰 표시(`getUserMedia`), 카메라/마이크 토글 동작.
- [ ] 권한 거부 → 플레이스홀더 + 다시 시도, 허용 후 복구.
- [ ] 언마운트 시 트랙 해제(카메라 LED 꺼짐 — 장치 점유 안 남음).
- [ ] 실 송출(S15P11A704-363): 방이 `LIVE`로 전환되고 프리뷰가 `ready`가 되면 `POST /rooms/{id}/live/publisher` 토큰으로 `session.connect` → `session.publish` 자동 실행 → 시청자(§1)에게 스트림이 보인다. 목 모드는 자체 스킵이므로 실 모드로만 검증.
- [ ] 송출 실패 시 판매자에게 오류 표시 + 수동 재시도(`retryBroadcast`)로 복구(상태가 안 변해 watch가 재발화하지 않는 경로).

## 3. 미디어 — 네트워크 대응 (LIVE-04, S15P11A704-213)

`features/live/media/LiveStage.vue`

- [ ] 회선 일시 끊김 → `reconnecting` 배지("재연결 중") + 마지막 프레임 유지, 복구 시 자동 재개.
- [ ] 자동 재연결 최종 실패(`sessionDisconnected` `networkDisconnect`) → 에러 상태.
- [ ] 프레임 없는 상태에서 재연결 → 검은 화면 대신 오버레이 유지.
- ℹ️ 네트워크 **품질 배지는 없다** — OpenVidu를 CE로 확정(S15P11A704-339)해 PRO·ENTERPRISE 전용 `networkQualityLevelChanged` 경로를 제거했다(S15P11A704-359). 대역폭 대응은 WebRTC/SFU 자동 조절에 맡긴다. 이 절 검증 대상은 위 재연결 경로뿐이다.
- ℹ️ **수동 수단도 없다** — 「영상 끄기 · 소리만」 토글(378)을 463에서 제거했다. 자동 조절이 실제로 동작하는지는 466에서 확인 중이며, 답이 "안 된다"면 378을 되살린다. 실연동 때 **저대역폭 회선에서 화질이 스스로 떨어지는지** 눈으로 확인해 두면 466의 답을 앞당길 수 있다.
- [ ] (466 확인용) 대역폭을 조인 상태에서 영상이 끊기지 않고 **화질만 떨어지는지** — 완전히 멈추면 자동 조절이 없다는 신호다.
- [ ] 미디어 끊김이 상태 채널(입찰·타이머)에 영향 없음(채널 분리).

## 4. 미디어 — 낙찰 스냅샷 (LIVE-06)

- ℹ️ **FE 검증 항목 없음** — BE 명세(`POST /rooms/{roomId}/live/snapshot`, body `{ dealId }`)상 **서버가 OpenVidu에서 직접 프레임을 캡처·S3 저장**하는 내부 흐름이다(S15P11A704-369). 214의 FE 클라 canvas 캡처·multipart 업로드(`snapshot.ts`·`uploadLiveSnapshot`)는 명세와 반대라 제거됐다 — FE는 이 엔드포인트를 호출하지 않는다. 스냅샷 캡처·저장 검증은 BE(S15P11A704-196) 소관.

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
| 이벤트 stateVersion 포함 여부 | 221 |
| 스냅샷에 remainingExtensions·mutedUntil 포함 | 350 / 301 |
| 채팅 FLAGGED 브로드캐스트·나중판정 전파 | 349 |
