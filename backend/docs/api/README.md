# API Specification

이 디렉터리는 [Notion 최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)의 API 명세 테이블과 WebSocket
이벤트 명세를 현재 백엔드 도메인 경계에 맞춰 동기화한 로컬 구현 계약이다.

- 동기화 기준일: 2026-07-27
- API·내부·WS 계약: 81개
- 별도 WebSocket 이벤트 계약: 11개

## 사용 원칙

- 에이전트는 작업 scope에 포함된 `docs/api/{domain}/**` 문서만 구현·수정한다.
- `확정` 상태의 계약을 구현 기준으로 사용한다.
- `작성 중`, `검토 중`, `예정`, 상태 미지정 항목은 확정 계약으로 간주하지 않는다.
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

## 도메인별 명세

### `auction`

- [도메인 명세 목록](./auction/README.md) — API·내부 계약 16개, WebSocket 이벤트 9개

### `auth`

- [도메인 명세 목록](./auth/README.md) — API·내부 계약 6개, WebSocket 이벤트 0개

### `bid`

- [도메인 명세 목록](./bid/README.md) — API·내부 계약 6개, WebSocket 이벤트 1개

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

