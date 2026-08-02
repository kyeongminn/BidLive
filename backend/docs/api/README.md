# API Specification

이 디렉터리는 [Notion 최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)의 API 명세 테이블과 WebSocket
이벤트 명세를 현재 백엔드 도메인 경계에 맞춰 동기화한 로컬 구현 계약이다.

- 동기화 기준일: 2026-07-27
- 명세 문서: **98건**
  - Notion 유래 93건 — API·내부·WS 계약 81 + 별도 WebSocket 이벤트 계약 12
  - 로컬 추가 5건 — Notion에 대응 문서가 없다. 파일명에 해시 접미사가 없는 것으로 구분한다
    (`common/websocket-message-format.md`, `media/events/live-ended.md`,
    `member/mem-03-*` 2건, `report/admin-01-get-admin-reports.md`)

## 사용 원칙

- 에이전트는 작업 scope에 포함된 `docs/api/{domain}/**` 문서만 구현·수정한다.
- `확정` 상태의 계약을 구현 기준으로 사용한다.
- `작성 중`, `검토 중`, `예정`, 상태 미지정 항목은 확정 계약으로 간주하지 않는다.
- ⚠️ **`상태`와 `구현`은 다른 축이다.** `상태: 확정`은 계약이 확정됐다는 뜻이고, 실제로 서버에
  붙었는지는 메타데이터 표의 **`구현` 행**이 말한다 — 아래 「구현 현황」 참조.
- 코드와 로컬 명세를 같은 변경에서 함께 갱신한다.
- Notion 원본을 변경했다면 관련 로컬 문서도 동기화한다.
- Notion과 로컬 문서가 다르면 구현을 추측하지 않고 차이와 영향을 먼저 보고한다.

## Notion 도메인 재분류

| Notion 분류 | 저장소 분류 |
| --- | --- |
| 회원 | 인증·OAuth는 `auth`, 프로필·약관·마이페이지는 `member` |
| 경매 | 경매방·결과·강제 종료는 `auction`, 거래는 `deal`, 신고는 `report`, 마이페이지 조회는 `member` |
| 방송 | OpenVidu·방송 세션은 `media`, 입찰 피드는 `bid`, 타이머·연장은 `auction` |
| AI | 상품 분석·검열은 `product`, 중간 입장 요약은 `auction`, 채팅 문맥 검열은 `chat` |
| 포인트 | `wallet` |
| 입찰·예측·채팅·공통 | `bid`, `prediction`, `chat`, `common` |

## 구현 현황 — 명세 98건 전수

> **`상태: 확정`은 "명세가 확정됐다"는 뜻이지 "구현됐다"는 뜻이 아니다.** 그래서 이 표는
> **`구현`(백엔드)과 `연동`(프론트) 두 축**을 따로 적는다. 한 축만 보면 「서버에 붙었는데 화면이
> 안 쓴다」와 「화면이 부르는데 서버에 도달할 데가 없다」가 둘 다 안 보인다 — 이번 대조에서
> 각각 8행·12행 나왔다.
>
> 마지막 대조: **2026-07-31** (`dev` `753a17d` 기준). 근거는 추측이 아니라 백엔드
> `@RestController`·`@MessageMapping` 매핑 전수와 프론트 호출부 전수 대조다.
>
> `BID-05`·`TIME_SYNC`과 폐기 이벤트 2행은 **2026-08-01**
> (`feat/S15P11A704-128`)에 관련 백엔드·프론트 코드를 다시 대조해 갱신했다.
>
> ⚠️ **이 표는 며칠이 아니라 몇 시간이면 낡는다.** 이 표를 만드는 두 시간 사이에 `dev`가 4커밋
> 나갔고 그중 `115`가 `AUCTION_EXTENDED` 행을 뒤집었다. 고칠 때 기억에 의존하지 말고 매핑을
> 다시 훑는다. 실제로 낡았던 적이 있다 — 2026-07-30 대조 뒤 개별 명세는 갱신됐는데 이 요약표만
> `DEAL-01`·`DEAL-06/08`을 ❌로 달고 있었다(`520`).
>
> ⚠️ **Jira 상태가 아니라 `dev`의 코드를 봤다.** 둘이 어긋난다 — `539`(CHAT-01 STOMP SEND
> 진입점)와 `245`(AI-05 검열 경고·뮤트 이벤트)는 **완료로 표시돼 있는데 `dev`에 코드가 없다.**
> 보드만 보면 끝난 일로 읽히는 자리다.

### 표기

| 기호 | `구현` (백엔드) | `연동` (프론트) |
| --- | --- | --- |
| ✅ | 진입점이 있고 호출 가능하다 | 화면이 실 API를 부른다 |
| 🟡 | 로직 또는 일부 트리거가 있으나 **계약 전체가 연결되지 않았다** | 계약 경로에 **목 분기**가 남아 있다 |
| ❌ | 없다 | 부르는 코드가 없다 |
| 🚫 | 폐기된 계약 | — |
| — | | 연동 대상이 아니다 (INTERNAL·서버 내부 처리) |

**🟡(구현)은 「미구현」이 아니라 「부분 구현 또는 연결 누락」이다.** 티켓 성격이 달라 구분한다.

### 집계

| | ✅ | 🟡 | ❌ | 🚫 | — |
| --- | ---: | ---: | ---: | ---: | ---: |
| **구현** | 67 | 12 | 16 | 3 | |
| **연동** | 58 | 9 | 15 | | 16 |

연동 `—` 16건(INTERNAL 13 + 폐기 3)을 빼면 **프론트가 붙여야 할 82행 중 58행이 붙었다.**

**세는 단위는 「행」이지 「기능」이 아니다.** 한 기능이 여러 행을 갖는다 — `CHAT-02`는 등록·해제
2행, `CHAT-01`은 송신·수신 2행이다. 기능 단위로 세면 같은 표에서 다른 숫자가 나온다.

---

### `auction` — 25건

[도메인 명세 목록](./auction/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ❌ | ❌ | `AI-03` | `GET` | [/api/v1/auction-rooms/{auctionId}/catch-up-summary](./auction/ai-03-get-auction-rooms-by-auctionid-catch-up-summary-2ae776eb.md) | 매핑 없음 (`75`) / 프론트는 `catchUpSummaryAvailable: false`로 카드를 감춘다 |
| 🟡 | 🟡 | `BID-03` | `POST` | [/api/v1/auctions/{auctionId}/extensions](./auction/bid-03-post-auctions-by-auctionid-extensions-408776eb.md) | `AuctionExtensionService`·`RedisAuctionExtensionProcessor`·`extend-auction.lua`·JPA 어댑터에 WS 발행(`115`)까지 있으나 **`@PostMapping("/extensions")`이 없어 패키지 밖 참조가 0건** (`81` 진행 중) / 목 `bids.ts:116` |
| 🟡 | ✅ | `BID-05` | `WS` | [/topic/auctions/{auctionId}](./auction/bid-05-ws-topic-auctions-by-auctionid-4ef776eb.md) | 연장 직후 `TIME_SYNC`는 `StompAuctionExtendedEventPublisher`가 발행한다. 구독·재연결·시작·30초 주기 트리거는 아직 없다 / `handlers.ts` 수신 구현 |
| ❌ | — | `BID-07` | `INTERNAL` | [내부 처리 (비크리 엔진)](./auction/bid-07-internal-internal-c29776eb.md) | `JpaAuctionResultQueryAdapter:21`이 「`auction_result`에 쓰는 운영 코드는 아직 없다」고 명시 (`89`, 진행 이벤트 연동 `145`). **이게 막혀 있어 아래 WS 이벤트 3개가 연쇄로 안 나간다** |
| ✅ | 🟡 | `DEAL-06, DEAL-08` | `GET` | [/api/v1/auction-rooms/{auctionId}/result](./auction/deal-06-deal-08-get-auction-rooms-by-auctionid-result-800776eb.md) | `AuctionResultController` / `resultSource.ts:20` 목 — **의도된 데모 경로다**(`results.ts`에 폴백이 없어 지우면 목 모드가 실 서버를 때린다) |
| ✅ | ✅ | `DEAL-09` | `POST` | [/api/v1/admin/auctions/{auctionId}/force-end](./auction/deal-09-post-admin-auctions-by-auctionid-force-end-0c1776eb.md) | `AdminAuctionForceEndController` / `useAdminForceEnd.ts:112`. ⚠️ `ADMIN` 계정이 아직 없다 |
| ✅ | ✅ | `ROOM-01` | `POST` | [/api/v1/auction-rooms](./auction/room-01-post-auction-rooms-177776eb.md) | `AuctionRoomCreationController` / `stores/room.ts:336` |
| ✅ | ✅ | `ROOM-02` | `GET` | [/api/v1/auction-rooms](./auction/room-02-get-auction-rooms-98a776eb.md) | `AuctionRoomListController` / `stores/room.ts:257`, `AdminView.vue:110` |
| ✅ | ✅ | `ROOM-02` | `GET` | [/api/v1/auctions/categories](./auction/room-02-get-auctions-categories-a23776eb.md) | `AuctionCategoryController` / `stores/category.ts:61` |
| ✅ | ✅ | `ROOM-03` | `GET` | [/api/v1/auction-rooms/{auctionId}](./auction/room-03-get-auction-rooms-by-auctionid-323776eb.md) | `AuctionRoomDetailController` / `ConsoleView`·`WaitingRoomView`·`RoomEditView` |
| 🚫 | — | `—` | `—` | [(문서)](./auction/room-03-get-auctions-categoryid-1-status-live-size-20-cursor-by-cursor-293776eb.md) | 폐기 (2026-07-30) — ROOM-02가 완전히 포함한다. 새 엔드포인트를 만들지 않는다 |
| ✅ | ✅ | `ROOM-04` | `DELETE` | [/api/v1/auction-rooms/{auctionId}](./auction/room-04-delete-auction-rooms-by-auctionid-53b776eb.md) | `AuctionRoomDeleteController` / `useRoomDelete.ts:50` |
| ✅ | ✅ | `ROOM-04` | `PATCH` | [/api/v1/auction-rooms/{auctionId}](./auction/room-04-patch-auction-rooms-by-auctionid-a9b776eb.md) | `AuctionRoomUpdateController` / `RoomEditView.vue:287` |
| ✅ | ✅ | `ROOM-05, LIVE-02` | `POST` | [/api/v1/auction-rooms/{auctionId}/start](./auction/room-05-live-02-post-auction-rooms-by-auctionid-start-4bf776eb.md) | `AuctionRoomStartController` / `ConsoleView.vue:146` |
| ✅ | ✅ | `ROOM-07` | `POST` | [/api/v1/auction-rooms/{auctionId}/join](./auction/room-07-post-auction-rooms-by-auctionid-join-9e0776eb.md) | `AuctionRoomJoinController` / `WaitingRoomView.vue:222` |
| ✅ | ❌ | `ROOM-08` | `GET` | [/api/v1/auction-rooms/upcoming](./auction/room-08-get-auction-rooms-upcoming-d7d776eb.md) | `UpcomingAuctionController` / `rooms.ts:339`에 정의만 있고 **호출부 0건** |
| ✅ | ✅ | `AUCTION_CANCELED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-canceled.md) | `StompAuctionCanceledEventPublisher:41` / `handlers.ts:123` |
| ❌ | ✅ | `AUCTION_ENDED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-ended.md) | 문자열 0건 (BID-07 연쇄, `89`) / `handlers.ts:117` |
| 🟡 | ✅ | `AUCTION_EXTENDED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-extended.md) | `StompAuctionExtendedEventPublisher:57`이 발행하나(`115`), 트리거인 `AuctionExtensionService`에 진입점이 없어 **도달 불가** — 위 BID-03과 한 몸이다 / `handlers.ts:113` |
| ❌ | ✅ | `AUCTION_NO_SALE` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-no-sale.md) | 문자열 0건 (BID-07 연쇄, `89`) / `handlers.ts:121` |
| 🚫 | — | `AUCTION_PAUSED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-paused.md) | 폐기 (2026-08-01) — 공개 일시정지 상태를 사용하지 않는다 |
| 🚫 | — | `AUCTION_RESUMED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-resumed.md) | 폐기 (2026-08-01) — 재개 이벤트 없이 기존 `endAt`을 유지한다 |
| ❌ | ✅ | `AUCTION_SETTLED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-settled.md) | 문자열 0건 (BID-07 연쇄, `89`) / `handlers.ts:119` |
| ✅ | ✅ | `AUCTION_STARTED` | `WS` | [/topic/auctions/{auctionId}](./auction/events/auction-started.md) | `StompAuctionStartedEventPublisher:52` / `handlers.ts:111` |
| 🟡 | ✅ | `TIME_SYNC` | `WS` | [/topic/auctions/{auctionId}](./auction/events/time-sync.md) | 연장 직후 발행만 구현. 구독·재연결·시작·30초 주기 발행이 남았다 / `handlers.ts` |

### `bid` — 8건

[도메인 명세 목록](./bid/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | — | `BID-01` | `INTERNAL` | [내부 처리 (원자적 입찰)](./bid/bid-01-internal-internal-0d0776eb.md) | `RedisBidProcessor` + `redis/lua/bid-process.lua`, `BidCommandService`가 호출 |
| ✅ | ✅ | `BID-02` | `WS` | [/topic/auctions/{auctionId}](./bid/bid-02-ws-topic-auctions-by-auctionid-0f1776eb.md) | `BidAcceptedWebSocketPublisher:34` / `handlers.ts:115` |
| ✅ | ✅ | `BID-04` | `WS` | [/topic/auctions/{auctionId} (Vibe 피드)](./bid/bid-04-ws-topic-auctions-by-auctionid-8a9776eb.md) | 같은 퍼블리셔의 `VIBE_MESSAGE` — 명세 예시와 같은 고정 문구다 / `handlers.ts:79` → `VibeOverlay.vue` |
| ✅ | ✅ | `BID-06` | `POST` | [/api/v1/auctions/{auctionId}/bids](./bid/bid-06-post-auctions-by-auctionid-bids-c39776eb.md) | `BidController` / `BidDock.vue:141` |
| ❌ | ❌ | `BID-08` | `GET` | [/api/v1/auctions/{auctionId}/bid-flow](./bid/bid-08-get-auctions-by-auctionid-bid-flow-f6e776eb.md) | `BidFlowResponse` DTO만 있고 매핑 0건 (`85`) / `bids.ts:134`에 정의·목 분기만 있고 호출부 0건 |
| ❌ | ❌ | `BID-10` | `WS` | [/topic/auctions/{auctionId} (집계 중)](./bid/bid-10-ws-topic-auctions-by-auctionid-09f776eb.md) | `SETTLEMENT_PROGRESS` 문자열 0건 (`86`) / 프론트 타입·핸들러 모두 없음 |
| ✅ | ✅ | `BID_ACCEPTED` | `WS` | [/topic/auctions/{auctionId}](./bid/events/bid-accepted.md) | `BidAcceptedWebSocketPublisher:34` (`AFTER_COMMIT`) / `handlers.ts:115` |
| ❌ | ❌ | `SETTLEMENT_PROGRESS` | `WS` | [/topic/auctions/{auctionId}](./bid/events/settlement-progress.md) | 문자열 0건 (`86`) / 프론트 타입·핸들러 없음 |

### `chat` — 12건

[도메인 명세 목록](./chat/README.md)

> ⚠️ **CHAT-01 전송 핸들러가 없어 이 도메인의 절반이 🟡이다.** `main`의 `@MessageMapping`은
> `StompTokenRenewalController:48`의 `/auth/renew` 하나뿐이고, `ChatSendService`는 `@Service`가
> 아니어서 빈이 아니다. 필터·슬로우 모드·질문 발행이 전부 그 뒤에 매달려 있다.

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ❌ | — | `AI-05` | `INTERNAL` | [내부 처리 (LLM 문맥 판정)](./chat/ai-05-internal-internal-d3b776eb.md) | `chat`에 LLM 호출·큐·백오프·DLQ 코드 없음 (`250`) (`product/infrastructure/gms`는 상품 검열이라 별건) |
| ❌ | ✅ | `AI-05` | `WS` | [/user/queue/moderation](./chat/ai-05-ws-user-queue-moderation-5bb776eb.md) | `MODERATION_WARNING`·`CHAT_MUTED` 발행 없음 — ⚠️ `245`가 완료인데 `dev`에 코드가 없다 / `liveSocket.ts:200` 구독 + `handlers.ts:265` |
| 🟡 | ✅ | `CHAT-01` | `WS` | [/app/auctions/{auctionId}/chat](./chat/chat-01-ws-app-auctions-by-auctionid-chat-1eb776eb.md) | `ChatSendService`가 빈이 아니고 `@MessageMapping`이 없어 **부를 자리가 없다** — ⚠️ `539`가 완료인데 `dev`에 없다 / `liveSocket.ts:314`이 SEND |
| 🟡 | ✅ | `CHAT-01` | `WS` | [/topic/auctions/{auctionId}/chat](./chat/chat-01-ws-topic-auctions-by-auctionid-chat-533776eb.md) | `StompChatMessageEventPublisher:33`은 있으나 트리거가 도달 불가. `NOTICE_*`만 실제 발행된다 / `handlers.ts:182` |
| ✅ | ❌ | `CHAT-02` | `DELETE` | [/api/v1/auctions/{auctionId}/chat/pin](./chat/chat-02-delete-auctions-by-auctionid-chat-pin-b6b776eb.md) | `PinnedNoticeController:46` / 프론트에 호출 함수 없음 — 수신 표시만 한다 |
| ✅ | ❌ | `CHAT-02` | `POST` | [/api/v1/auctions/{auctionId}/chat/pin](./chat/chat-02-post-auctions-by-auctionid-chat-pin-516776eb.md) | `PinnedNoticeController:33` / 호스트 콘솔에도 호출부 없음 |
| 🟡 | — | `CHAT-03` | `INTERNAL` | [내부 처리 (룰 기반 필터)](./chat/chat-03-internal-internal-127776eb.md) | `RuleBasedChatContentFilter`가 빈 등록되나 유일 소비자가 `ChatSendService`라 실행 경로가 없다. 결과값 `maskedFields`는 `ChatPanel.vue:241`이 표시만 한다 |
| 🟡 | — | `CHAT-04` | `INTERNAL` | [내부 처리 (슬로우 모드)](./chat/chat-04-internal-internal-b00776eb.md) | `RedisChatSlowModeChecker` 빈 등록. 호출부가 `ChatSendPolicy`→`ChatSendService`뿐이라 도달 불가 |
| ❌ | 🟡 | `CHAT-06` | `DELETE` | [/api/v1/auctions/{auctionId}/questions/{questionId}](./chat/chat-06-delete-auctions-by-auctionid-questions-by-questionid-12a776eb.md) | `questions` REST 컨트롤러 자체가 없다 / `questions.ts:84` + `ConsoleView.vue:274`, 목 분기 `questions.ts:85` |
| ❌ | 🟡 | `CHAT-06` | `GET` | [/api/v1/auctions/{auctionId}/questions](./chat/chat-06-get-auctions-by-auctionid-questions-e0c776eb.md) | 위와 동일 / `useQuestionQueue.ts:100,145`, 목 분기 `questions.ts:70` |
| 🟡 | ✅ | `CHAT-06` | `WS` | [/app/auctions/{auctionId}/chat](./chat/chat-06-ws-app-auctions-by-auctionid-chat-781776eb.md) | CHAT-01과 같은 목적지 — `@MessageMapping` 없음. `isQuestion`은 DTO에만 존재 / `liveSocket.ts:314` |
| 🟡 | ✅ | `CHAT-06` | `WS` | [/topic/auctions/{auctionId}/questions](./chat/chat-06-ws-topic-auctions-by-auctionid-questions-5ec776eb.md) | 구독 권한 검증만 구현(`StompSubscriptionDestinationResolver:17` 호스트 전용). `QUESTION_ADDED/REMOVED` 발행 없음 / `liveSocket.ts:196` |

### `common` — 6건

[도메인 명세 목록](./common/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ✅ | `—` | `—` | [WebSocket 공통 메시지 형식](./common/websocket-message-format.md) | `common/event/WsEvent`를 모든 STOMP 퍼블리셔가 봉투로 쓴다 / `socket/types.ts:27`이 같은 규격 |
| ✅ | ✅ | `WS-01` | `WS` | [/app/auth/renew](./common/ws-01-ws-app-auth-renew-e0d776eb.md) | `StompTokenRenewalController:48` / `liveSocket.ts:130` |
| ✅ | ✅ | `WS-01` | `WS` | [/ws](./common/ws-01-ws-ws-053776eb.md) | `WebSocketConfig:43` + `StompConnectAuthenticationInterceptor` / `liveSocket.ts:95` |
| ✅ | — | `WS-02` | `INTERNAL` | [내부 처리 (구독 권한 검증)](./common/ws-02-internal-internal-146776eb.md) | `StompSubscriptionAuthorizationInterceptor`, `WebSocketConfig:62-67` 등록 |
| ❌ | ✅ | `WS-03` | `GET` | [/api/v1/auctions/{auctionId}/realtime-state](./common/ws-03-get-auctions-by-auctionid-realtime-state-9b3776eb.md) | ⚠️ **`realtime-state` 문자열 0건** (`261`, 후속 `350`) / `realtimeState.ts:68`이 **목 분기 없이 실호출**한다 — 실서버에서 재접속 스냅샷 복원이 통째로 실패한다 |
| ✅ | ✅ | `WS-04` | `WS` | [/user/queue/errors](./common/ws-04-ws-user-queue-errors-498776eb.md) | `SimpUserWebSocketErrorPublisher:42` / `liveSocket.ts:204` → `AUTH_EXPIRED` 재인증 |

### `deal` — 6건

[도메인 명세 목록](./deal/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ❌ | `DEAL-01` | `GET` | [/api/v1/members/me/deals](./deal/deal-01-get-members-me-deals-4a7776eb.md) | `MyDealListController` / `shared/api/deals.ts`에는 `todos`뿐 — 호출 함수가 없다 |
| ✅ | — | `DEAL-05` | `INTERNAL` | [내부 처리 (7일 자동 확정)](./deal/deal-05-internal-internal-a43776eb.md) | `DealAutoConfirmService` + `DealAutoConfirmScheduler` (489) |
| ✅ | ✅ | `DEAL-05` | `PATCH` | [/api/v1/deals/{dealId}/shipping-address](./deal/deal-05-patch-deals-by-dealid-shipping-address-620776eb.md) | `DealEscrowController:30` / `useDealAction.ts:135` |
| ✅ | ✅ | `DEAL-05` | `POST` | [/api/v1/deals/{dealId}/receipt-confirmation](./deal/deal-05-post-deals-by-dealid-receipt-confirmation-f26776eb.md) | `DealEscrowController:57` / `useDealAction.ts:117` |
| ✅ | ✅ | `DEAL-05` | `POST` | [/api/v1/deals/{dealId}/shipment-confirmation](./deal/deal-05-post-deals-by-dealid-shipment-confirmation-255776eb.md) | `DealEscrowController:46` / `useDealAction.ts:104` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/me/deals/todos](./deal/mem-02-get-members-me-deals-todos-27e776eb.md) | `DealTodoController` / `MyPageView.vue:102` |

### `media` — 7건

[도메인 명세 목록](./media/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ❌ | `LIVE_ENDED` | `WS` | [/topic/rooms/{roomId}/live](./media/events/live-ended.md) | `StompLiveBroadcastEventPublisher:36` / 프론트는 `/topic/auctions/*`와 `/user/queue/*`만 구독한다 |
| ✅ | 🟡 | `LIVE-01` | `POST` | [/api/v1/rooms/{roomId}/live/publisher](./media/live-01-post-rooms-by-roomid-live-publisher-404776eb.md) | `LiveTokenController:23` / `media/api.ts:88` + `PublisherPreview.vue:103`, 목 분기 `api.ts:89` |
| ✅ | 🟡 | `LIVE-01` | `POST` | [/api/v1/rooms/{roomId}/live/subscriber](./media/live-01-post-rooms-by-roomid-live-subscriber-310776eb.md) | `LiveTokenController:35` / `media/api.ts:98` + `LiveStage.vue:339`, 목 분기 `api.ts:99` |
| ✅ | 🟡 | `LIVE-02` | `POST` | [/api/v1/rooms/{roomId}/live/end](./media/live-02-post-rooms-by-roomid-live-end-502776eb.md) | `LiveBroadcastEndController:22` / `media/api.ts:108` + `ConsoleView.vue:203`, 목 분기 `api.ts:109` |
| ✅ | — | `LIVE-03` | `INTERNAL` | [내부 처리 (접속 세션 집계)](./media/live-03-internal-internal-3fa776eb.md) | `ViewerSessionStompEventListener` + `ViewerSessionTrackingService` + `RedisViewerSessionStore` |
| ✅ | ✅ | `LIVE-03` | `WS` | [/topic/auctions/{auctionId}/viewers](./media/live-03-ws-topic-auctions-by-auctionid-viewers-f7f776eb.md) | `StompViewerCountPublisher:32` / `liveSocket.ts:191` → `handlers.ts:197` |
| ✅ | ❌ | `LIVE-06` | `POST` | [/api/v1/rooms/{roomId}/live/snapshot](./media/live-06-post-rooms-by-roomid-live-snapshot-ef6776eb.md) | ⚠️ **명세 해석 충돌.** 명세는 A안(프론트가 캡처해 multipart 업로드)이고 `LiveSnapshotController:40`이 파트 이름(`image`·`auctionId`)까지 일치한다. 프론트는 `214`에서 「서버가 직접 캡처한다」로 판단해 업로드 코드를 지웠고, 그 근거를 적은 `media/api.ts:116` 주석이 낡았다 |

### `member` — 10건

[도메인 명세 목록](./member/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/me](./member/mem-02-get-members-me-58a776eb.md) | `ProfileQueryController` / `MyPageView.vue:118`, `stores/auth.ts:448` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/hosted](./member/mem-02-get-members-me-auctions-hosted-bdc776eb.md) | `HostedAuctionQueryController` / `MyAuctionsPanel.vue:66` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/participated](./member/mem-02-get-members-me-auctions-participated-87d776eb.md) | `ParticipatedAuctionQueryController` / `MyAuctionsPanel.vue:67` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/won](./member/mem-02-get-members-me-auctions-won-a2d776eb.md) | `WonAuctionQueryController` / `MyAuctionsPanel.vue:65` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/members/nickname-availability](./member/mem-02-get-members-nickname-availability-0de776eb.md) | `NicknameAvailabilityController` / `OnboardingStep.vue:92` |
| ✅ | ✅ | `MEM-02` | `GET` | [/api/v1/terms?purpose=ONBOARDING](./member/mem-02-get-terms-purpose-onboarding-3af776eb.md) | `TermsController` / `stores/auth.ts:179` |
| ✅ | ✅ | `MEM-02` | `PATCH` | [/api/v1/members/me](./member/mem-02-patch-members-me-2fc776eb.md) | `ProfileUpdateController` / `stores/auth.ts:343` |
| ✅ | ✅ | `MEM-02` | `POST` | [/api/v1/members/me/terms-agreements](./member/mem-02-post-members-me-terms-agreements-662776eb.md) | `TermsAgreementController` / `OnboardingView.vue:37` |
| ✅ | ✅ | `MEM-03` | `GET` | [/api/v1/members/me/settlement-account](./member/mem-03-get-members-me-settlement-account.md) | `SettlementAccountQueryController` (490) / `WithdrawView.vue:97`. ⚠️ 이 문서는 메타데이터 표가 없어 경로를 본문 Request 블록에서 읽어야 한다 |
| ✅ | ✅ | `MEM-03` | `PUT` | [/api/v1/members/me/settlement-account](./member/mem-03-put-members-me-settlement-account.md) | `SettlementAccountUpdateController` (490) / `WithdrawView.vue:145`. 위와 같이 메타데이터 표 없음 |

### `prediction` — 6건

[도메인 명세 목록](./prediction/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ✅ | `PREDICTION_SETTLED` | `WS` | [/topic/auctions/{auctionId}](./prediction/events/prediction-settled.md) | `PredictionSettledWebSocketPublisher:28` / `handlers.ts:125` |
| ✅ | ✅ | `PRED-01` | `POST` | [/api/v1/auctions/{auctionId}/predictions](./prediction/pred-01-post-auctions-by-auctionid-predictions-a9e776eb.md) | `PredictionController` / `stores/prediction.ts:88` ← `PredictionDock.vue:104` |
| ✅ | 🟡 | `PRED-02` | `GET` | [/api/v1/auctions/{auctionId}/prediction-results](./prediction/pred-02-get-auctions-by-auctionid-prediction-results-60d776eb.md) | `PredictionResultController` / `resultSource.ts:28` 목 — DEAL-06/08과 같은 의도된 데모 경로다 |
| ✅ | — | `PRED-03` | `INTERNAL` | [내부 처리 (고정 배당 정산)](./prediction/pred-03-internal-internal-49b776eb.md) | `PredictionSettlementService` + `PredictionSettlementPolicy` |
| ✅ | ❌ | `PRED-04` | `GET` | [/api/v1/members/me/prediction-achievements](./prediction/pred-04-get-members-me-prediction-achievements-a61776eb.md) | `PredictionAchievementController` (`103` 완료) / `frontend/src` 전체에 `achievement` 문자열 **0건** |
| 🟡 | 🟡 | `PRED-05` | `GET` | [/api/v1/predictions/leaderboards/daily](./prediction/pred-05-get-predictions-leaderboards-daily-0fc776eb.md) | `PredictionLeaderboardQueryService`·JPA 어댑터·Redis Top10 캐시·Request/Response DTO까지 있으나 **컨트롤러가 없어 DTO 참조가 0건** (`104` 진행 중) / `HomeTicker.vue:48`·`LeaderboardPanel.vue:26`, 목 분기 `predictions.ts:161` |

### `product` — 3건

[도메인 명세 목록](./product/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ❌ | ❌ | `AI-01` | `POST` | [/api/v1/ai/products/analyze](./product/ai-01-post-ai-products-analyze-e36776eb.md) | 매핑 없음 (`97`, 프론트 `415`) / 프론트 호출 0건 |
| ❌ | ❌ | `AI-02` | `POST` | [/api/v1/ai/price-recommendations](./product/ai-02-post-ai-price-recommendations-12b776eb.md) | 매핑 없음 (`98`, 프론트 `415`) / 프론트 호출 0건 |
| ✅ | ✅ | `AI-04` | `POST` | [/api/v1/ai/products/inspect](./product/ai-04-post-ai-products-inspect-d62776eb.md) | `ProductInspectionController` (`SecurityConfig:117`) / `RoomCreateView.vue` 1단계 「다음」에서 호출 |

### `report` — 2건

[도메인 명세 목록](./report/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ✅ | `ADMIN-01` | `GET` | [/api/v1/admin/reports](./report/admin-01-get-admin-reports.md) | `AdminReportController` / `AdminView.vue:108`. Notion 원본이 없는 로컬 계약이다 (525) |
| ✅ | ✅ | `DEAL-04` | `POST` | [/api/v1/auctions/{auctionId}/reports](./report/deal-04-post-auctions-by-auctionid-reports-b7d776eb.md) | `AuctionReportController` / `useAuctionReport.ts:48` |

### `wallet` — 7건

[도메인 명세 목록](./wallet/README.md)

> 지갑 호출은 `shared/api/wallets.ts`가 아니라 **`stores/wallet.ts` 경유**다. API 파일만 보면
> 미연동으로 오판한다.

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | ✅ | `PNT-01` | `GET` | [/api/v1/members/me/wallets](./wallet/pnt-01-get-members-me-wallets-2e8776eb.md) | `WalletQueryController` / `stores/wallet.ts:174` ← `AppHeader.vue:40` 외 4개 화면 |
| ✅ | ✅ | `PNT-01` | `POST` | [/api/v1/members/me/wallets/trade/charge](./wallet/pnt-01-post-members-me-wallets-trade-charge-4b6776eb.md) | `TradePointChargeController` / `stores/wallet.ts:265` ← `ChargeView.vue:84` |
| ✅ | ✅ | `PNT-01` | `POST` | [/api/v1/members/me/wallets/trade/refunds](./wallet/pnt-01-post-members-me-wallets-trade-refunds-b98776eb.md) | `TradePointRefundController` / `stores/wallet.ts:296` ← `WithdrawView.vue:166` |
| ✅ | ✅ | `PNT-02` | `GET` | [/api/v1/members/me/point-ledgers](./wallet/pnt-02-get-members-me-point-ledgers-499776eb.md) | `PointLedgerQueryController` / `stores/wallet.ts:213,238` ← `WalletView.vue:314` |
| ✅ | — | `PNT-03` | `INTERNAL` | [내부 처리 (홀드·해제·정산)](./wallet/pnt-03-internal-internal-556776eb.md) | `TradePointOperationService` (498), 호출부 `BidCommandService:35`·`AuctionForceEndService:59` |
| ❌ | ❌ | `PNT-04` | `POST` | [/api/v1/payments/charge](./wallet/pnt-04-post-payments-charge-f44776eb.md) | 백엔드 전체에 `payments` 매핑 없음 / `ChargeView.vue:9` 주석에 「별도 흐름」으로만 언급 |
| 🟡 | — | `PNT-05` | `INTERNAL` | [내부 처리 (베팅 포인트 지급)](./wallet/pnt-05-internal-internal-fa7776eb.md) | `BettingPointGrantService` 본체는 원장·멱등까지 실구현이나 **자기 파일 밖 참조가 0건** — 가입·출석 어디서도 안 부른다 (505) |

### `auth` — 6건

[도메인 명세 목록](./auth/README.md)

| 구현 | 연동 | 기능 ID | Method | Path / Destination | 근거 |
| --- | --- | --- | --- | --- | --- |
| ✅ | — | `MEM-01` | `GET` | [/login/oauth2/code/kakao](./auth/mem-01-get-login-oauth2-code-kakao-aa6776eb.md) | Spring Security `oauth2Login` (`SecurityConfig:216-217`) — 프레임워크 제공 / 브라우저 리다이렉트라 프론트 호출 코드가 없다. 복귀 지점은 별개 경로인 `/oauth/callback`이다 |
| ✅ | ✅ | `MEM-01` | `GET` | [/oauth2/authorization/kakao](./auth/mem-01-get-oauth2-authorization-kakao-203776eb.md) | Spring Security `oauth2Login` (`SecurityConfig:216`) / `auth.ts:69` ← `useKakaoAuth.ts:59` |
| ✅ | — | `MEM-01` | `INTERNAL` | [내부 처리 (OAuth 자동 가입)](./auth/mem-01-internal-internal-951776eb.md) | `KakaoOAuth2AuthenticationSuccessHandler:24` → `OAuthMemberProvisioningService` |
| ✅ | ✅ | `MEM-01` | `POST` | [/api/v1/auth/logout](./auth/mem-01-post-auth-logout-fbb776eb.md) | `LogoutController` / `stores/auth.ts:409` ← `MyPageView.vue:181` |
| ✅ | ✅ | `MEM-01` | `POST` | [/api/v1/auth/oauth2/token](./auth/mem-01-post-auth-oauth2-token-769776eb.md) | `OAuthTokenController` / `OAuthCallbackView.vue:63` |
| ✅ | ✅ | `MEM-01` | `POST` | [/api/v1/auth/refresh](./auth/mem-01-post-auth-refresh-1a0776eb.md) | `AccessTokenRefreshController` / `shared/api/http.ts:23` 401 인터셉터가 자동 호출 |

---

## 읽는 법 — 남은 일의 성격이 네 가지다

숫자는 전부 **행 수**이고, 괄호 안은 표에서 그 묶음을 뽑는 조건이다.

**① 서버에 붙었는데 화면이 안 쓴다 — 7행** (구현 ✅ · 연동 ❌).
`ROOM-08` · `CHAT-02` POST · `CHAT-02` DELETE · `DEAL-01` · `LIVE_ENDED` · `LIVE-06` ·
`PRED-04`(BE는 `103` 완료). **프론트 작업만 남았다.**

**② 화면 계약에 비해 서버 구현이 부족하다 — 12행.**

- 서버에 아예 없다 — 5행 (구현 ❌ · 연동 ✅): `WS-03`(`261`) · `AI-05` WS(`250`) ·
  `AUCTION_ENDED` · `AUCTION_NO_SALE` · `AUCTION_SETTLED`(뒤 셋은 `89` 연쇄)
- 코드가 일부 있거나 도달하지 못한다 — 7행 (구현 🟡 · 연동 ✅): `BID-05` · `TIME_SYNC` ·
  `CHAT-01` 송·수신 2행 · `CHAT-06` WS 2행 · `AUCTION_EXTENDED`

`BID-05`와 `TIME_SYNC`는 연장 직후 발행만 있고 구독·재연결·시작·30초 주기 트리거가 남았다.
`WS-03 realtime-state`는 프론트에 목 분기가 없어 실서버 재접속 스냅샷 복원이 실패한다.

**③ 로직 또는 일부 구현은 있지만 계약 전체가 연결되지 않았다 — 12행** (구현 🟡).
`BID-03` 연장(`81`) · `AUCTION_EXTENDED` · `BID-05` · `TIME_SYNC` ·
`PRED-05` 리더보드(`104`) · `PNT-05` 베팅 포인트 지급(`505`) ·
`CHAT-01` 계열 6행(`539`).
`BID-05` 계열은 일부 발생 조건만 구현됐고, 나머지는 컨트롤러나 빈 등록 같은 연결 지점이 빠졌다.
**미구현과 부분 구현·연결 누락은 티켓 성격이 다르다.**

**④ 양쪽 다 없다 — 나머지.** `AI-01`(`97`) · `AI-02`(`98`) · `AI-03`(`75`) ·
`PNT-04` 결제 · `BID-07` 비크리 엔진(`89`) · `BID-08`(`85`) · `BID-10`(`86`) ·
`SETTLEMENT_PROGRESS` · `AI-05` LLM 판정(`250`).
폐기된 `AUCTION_PAUSED`·`AUCTION_RESUMED`는 구현 대상에서 제외한다.

**`BID-07` 비크리 엔진이 최대 병목이다.** 이게 없어서 경매가 정상 종료되지 않고,
`AUCTION_ENDED`·`NO_SALE`·`SETTLED`와 `BID-10` 집계 진행 이벤트가 전부 연쇄로 막혀 있다
(`89` · 진행 이벤트 연동은 `145`).

## 공통 WebSocket 형식

- [WebSocket 공통 메시지 형식](./common/websocket-message-format.md)

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [API 명세 테이블](https://app.notion.com/p/53e776ebfd6882529d6381be639c7de9)
- [WebSocket 이벤트 명세](https://app.notion.com/p/728776ebfd6883f89ae201878be07850)
