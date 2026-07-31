# API Specification

이 디렉터리는 [Notion 최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)의 API 명세 테이블과 WebSocket
이벤트 명세를 현재 백엔드 도메인 경계에 맞춰 동기화한 로컬 구현 계약이다.

- 동기화 기준일: 2026-07-27
- API·내부·WS 계약: 81개
- 별도 WebSocket 이벤트 계약: 12개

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

## 구현 현황 — 담당자 `신희원` (42건)

> **`상태: 확정`은 "명세가 확정됐다"는 뜻이지 "구현됐다"는 뜻이 아니다.** 둘이 자주 혼동돼서
> 각 명세의 메타데이터 표에 **`| 구현 |` 행**을 따로 넣었다. 근거는 추측이 아니라
> **백엔드 소스의 `@RestController` 매핑 전수 대조**이고, 컨트롤러 클래스명을 함께 적었다.
>
> 마지막 대조: **2026-07-31** (`dev` `0333ec4` 기준). ⚠️ **이 표는 며칠이면 낡는다** — 고칠 때
> 기억에 의존하지 말고 매핑을 다시 훑는다.
>
> 실제로 낡았던 적이 있다: 2026-07-30 대조 뒤 개별 명세의 `| 구현 |` 행은 갱신됐는데
> **이 요약표만 DEAL-01·DEAL-06/08을 ❌로 달고 있었다** (S15P11A704-520). 두 곳을 같이 고친다.

| | 기능 ID | Method | Path / Destination | 근거 · 비고 |
| --- | --- | --- | --- | --- |
| ❌ | `AI-03` | `GET` | [/api/v1/auction-rooms/{auctionId}/catch-up-summary](./auction/ai-03-get-auction-rooms-by-auctionid-catch-up-summary-2ae776eb.md) | 프론트는 `catchUpSummaryAvailable: false`로 카드를 감춘다 (ROOM-07 join 응답) |
| 🚫 | `—` | `—` | [(문서)](./auction/room-03-get-auctions-categoryid-1-status-live-size-20-cursor-by-cursor-293776eb.md) | 폐기 (2026-07-30) — ROOM-02가 완전히 포함한다. 새 엔드포인트를 만들지 않는다 |
| ✅ | `DEAL-01` | `GET` | [/api/v1/members/me/deals](./deal/deal-01-get-members-me-deals-4a7776eb.md) | `MyDealListController` |
| ✅ | `DEAL-04` | `POST` | [/api/v1/auctions/{auctionId}/reports](./report/deal-04-post-auctions-by-auctionid-reports-b7d776eb.md) | `AuctionReportController` |
| ✅ | `DEAL-05` | `INTERNAL` | [내부 처리](./deal/deal-05-internal-internal-a43776eb.md) | `DealAutoConfirmService` (S15P11A704-489) — 발송 7일 경과 자동 확정 배치 |
| ✅ | `DEAL-05` | `PATCH` | [/api/v1/deals/{dealId}/shipping-address](./deal/deal-05-patch-deals-by-dealid-shipping-address-620776eb.md) | `DealEscrowController` |
| ✅ | `DEAL-05` | `POST` | [/api/v1/deals/{dealId}/receipt-confirmation](./deal/deal-05-post-deals-by-dealid-receipt-confirmation-f26776eb.md) | `DealEscrowController` |
| ✅ | `DEAL-05` | `POST` | [/api/v1/deals/{dealId}/shipment-confirmation](./deal/deal-05-post-deals-by-dealid-shipment-confirmation-255776eb.md) | `DealEscrowController` |
| ✅ | `DEAL-06, DEAL-08` | `GET` | [/api/v1/auction-rooms/{auctionId}/result](./auction/deal-06-deal-08-get-auction-rooms-by-auctionid-result-800776eb.md) | `AuctionResultController` |
| ✅ | `DEAL-09` | `POST` | [/api/v1/admin/auctions/{auctionId}/force-end](./auction/deal-09-post-admin-auctions-by-auctionid-force-end-0c1776eb.md) | `AdminAuctionForceEndController` (S15P11A704-522) — ⚠️ ADMIN 계정이 아직 없다 |
| ✅ | `MEM-01` | `GET` | [/login/oauth2/code/kakao](./auth/mem-01-get-login-oauth2-code-kakao-aa6776eb.md) | Spring Security `oauth2Login` (`SecurityConfig`) — 프레임워크 제공 |
| ✅ | `MEM-01` | `GET` | [/oauth2/authorization/kakao](./auth/mem-01-get-oauth2-authorization-kakao-203776eb.md) | Spring Security `oauth2Login` (`SecurityConfig`) — 프레임워크 제공 |
| ✅ | `MEM-01` | `INTERNAL` | [내부 처리](./auth/mem-01-internal-internal-951776eb.md) | `KakaoOAuth2AuthenticationSuccessHandler` — OAuth 콜백에서 신규 회원 자동 가입 |
| ✅ | `MEM-01` | `POST` | [/api/v1/auth/logout](./auth/mem-01-post-auth-logout-fbb776eb.md) | `LogoutController` |
| ✅ | `MEM-01` | `POST` | [/api/v1/auth/oauth2/token](./auth/mem-01-post-auth-oauth2-token-769776eb.md) | `OAuthTokenController` |
| ✅ | `MEM-01` | `POST` | [/api/v1/auth/refresh](./auth/mem-01-post-auth-refresh-1a0776eb.md) | `AccessTokenRefreshController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/me/deals/todos](./deal/mem-02-get-members-me-deals-todos-27e776eb.md) | `DealTodoController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/me](./member/mem-02-get-members-me-58a776eb.md) | `ProfileQueryController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/hosted](./member/mem-02-get-members-me-auctions-hosted-bdc776eb.md) | `HostedAuctionQueryController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/participated](./member/mem-02-get-members-me-auctions-participated-87d776eb.md) | `ParticipatedAuctionQueryController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/me/auctions/won](./member/mem-02-get-members-me-auctions-won-a2d776eb.md) | `WonAuctionQueryController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/members/nickname-availability](./member/mem-02-get-members-nickname-availability-0de776eb.md) | `NicknameAvailabilityController` |
| ✅ | `MEM-02` | `GET` | [/api/v1/terms?purpose=ONBOARDING](./member/mem-02-get-terms-purpose-onboarding-3af776eb.md) | `TermsController` |
| ✅ | `MEM-02` | `PATCH` | [/api/v1/members/me](./member/mem-02-patch-members-me-2fc776eb.md) | `ProfileUpdateController` |
| ✅ | `MEM-02` | `POST` | [/api/v1/members/me/terms-agreements](./member/mem-02-post-members-me-terms-agreements-662776eb.md) | `TermsAgreementController` |
| ✅ | `PNT-01` | `GET` | [/api/v1/members/me/wallets](./wallet/pnt-01-get-members-me-wallets-2e8776eb.md) | `WalletQueryController` |
| ✅ | `PNT-01` | `POST` | [/api/v1/members/me/wallets/trade/charge](./wallet/pnt-01-post-members-me-wallets-trade-charge-4b6776eb.md) | `TradePointChargeController` |
| ✅ | `PNT-01` | `POST` | [/api/v1/members/me/wallets/trade/refunds](./wallet/pnt-01-post-members-me-wallets-trade-refunds-b98776eb.md) | `TradePointRefundController` |
| ✅ | `PNT-02` | `GET` | [/api/v1/members/me/point-ledgers](./wallet/pnt-02-get-members-me-point-ledgers-499776eb.md) | `PointLedgerQueryController` |
| ✅ | `PNT-03` | `INTERNAL` | [내부 처리](./wallet/pnt-03-internal-internal-556776eb.md) | `TradePointOperationService` (S15P11A704-498) — 홀드·해제·정산 |
| ✅ | `PNT-05` | `INTERNAL` | [내부 처리](./wallet/pnt-05-internal-internal-fa7776eb.md) | `BettingPointGrantService` (S15P11A704-505) — 베팅 포인트 지급 |
| ✅ | `ROOM-01` | `POST` | [/api/v1/auction-rooms](./auction/room-01-post-auction-rooms-177776eb.md) | `AuctionRoomCreationController` |
| ✅ | `ROOM-02` | `GET` | [/api/v1/auction-rooms](./auction/room-02-get-auction-rooms-98a776eb.md) | `AuctionRoomListController` |
| ✅ | `ROOM-02` | `GET` | [/api/v1/auctions/categories](./auction/room-02-get-auctions-categories-a23776eb.md) | `AuctionCategoryController` |
| ✅ | `ROOM-03` | `GET` | [/api/v1/auction-rooms/{auctionId}](./auction/room-03-get-auction-rooms-by-auctionid-323776eb.md) | `AuctionRoomDetailController` |
| ✅ | `ROOM-04` | `DELETE` | [/api/v1/auction-rooms/{auctionId}](./auction/room-04-delete-auction-rooms-by-auctionid-53b776eb.md) | `AuctionRoomDeleteController` |
| ✅ | `ROOM-04` | `PATCH` | [/api/v1/auction-rooms/{auctionId}](./auction/room-04-patch-auction-rooms-by-auctionid-a9b776eb.md) | `AuctionRoomUpdateController` |
| ✅ | `ROOM-05, LIVE-02` | `POST` | [/api/v1/auction-rooms/{auctionId}/start](./auction/room-05-live-02-post-auction-rooms-by-auctionid-start-4bf776eb.md) | `AuctionRoomStartController` |
| ✅ | `ROOM-07` | `POST` | [/api/v1/auction-rooms/{auctionId}/join](./auction/room-07-post-auction-rooms-by-auctionid-join-9e0776eb.md) | `AuctionRoomJoinController` |
| ✅ | `ROOM-08` | `GET` | [/api/v1/auction-rooms/upcoming](./auction/room-08-get-auction-rooms-upcoming-d7d776eb.md) | `UpcomingAuctionController` |
| ✅ | `—` | `—` | [(문서)](./member/mem-03-get-members-me-settlement-account.md) | `SettlementAccountQueryController` (S15P11A704-490) |
| ✅ | `—` | `—` | [(문서)](./member/mem-03-put-members-me-settlement-account.md) | `SettlementAccountUpdateController` (S15P11A704-490) |

**구현 40 · 미구현 1 · 폐기 1**

남은 1건은 중간 입장 요약(`AI-03`)뿐이고, 프론트는 `catchUpSummaryAvailable: false`로 카드를 감춘다.
결과 조회(`DEAL-06`·`DEAL-08`)와 거래 목록(`DEAL-01`)이 붙으면서 프론트의 REST 목은
「서버에 컨트롤러가 없는 것」만 남았다 (`frontend/src/shared/api/mock.ts` 머리말 참조).
가장 큰 덩어리는 이제 REST가 아니라 **라이브·대기방 소켓**이다.

⚠️ 강제 종료(`DEAL-09`)는 **엔드포인트만 있고 부를 화면도 `ADMIN` 계정도 아직 없다** —
「구현됨」이 「쓸 수 있음」은 아니다. 확보 방법은 `525`에서 정한다.

## 도메인별 명세

### `auction`

- [도메인 명세 목록](./auction/README.md) — API·내부 계약 16개, WebSocket 이벤트 9개

### `auth`

- [도메인 명세 목록](./auth/README.md) — API·내부 계약 6개, WebSocket 이벤트 0개

### `bid`

- [도메인 명세 목록](./bid/README.md) — API·내부 계약 6개, WebSocket 이벤트 2개

### `chat`

- [도메인 명세 목록](./chat/README.md) — API·내부 계약 12개, WebSocket 이벤트 0개

### `common`

- [도메인 명세 목록](./common/README.md) — API·내부 계약 5개, WebSocket 이벤트 0개

### `deal`

- [도메인 명세 목록](./deal/README.md) — API·내부 계약 6개, WebSocket 이벤트 0개

### `media`

- [도메인 명세 목록](./media/README.md) — API·내부 계약 6개, WebSocket 이벤트 0개

### `member`

- [도메인 명세 목록](./member/README.md) — API·내부 계약 8개, WebSocket 이벤트 0개

### `prediction`

- [도메인 명세 목록](./prediction/README.md) — API·내부 계약 5개, WebSocket 이벤트 1개

### `product`

- [도메인 명세 목록](./product/README.md) — API·내부 계약 3개, WebSocket 이벤트 0개

### `report`

- [도메인 명세 목록](./report/README.md) — API·내부 계약 1개, WebSocket 이벤트 0개

### `wallet`

- [도메인 명세 목록](./wallet/README.md) — API·내부 계약 7개, WebSocket 이벤트 0개

## 공통 WebSocket 형식

- [WebSocket 공통 메시지 형식](./common/websocket-message-format.md)

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [API 명세 테이블](https://app.notion.com/p/53e776ebfd6882529d6381be639c7de9)
- [WebSocket 이벤트 명세](https://app.notion.com/p/728776ebfd6883f89ae201878be07850)

