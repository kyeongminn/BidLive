# 대기방 입장 및 상태 조회

> ⚠️ **이 사본은 2026-07-27 기준이라 최신이 아니다 (확인 2026-07-30).**
> 원본이 2026-07-29에 개정되어 응답 최상위에 **`serverTime`**(입장 판정 후 응답 생성 시점의
> 서버 시각)이 추가됐다. 각 요청의 `serverTime`은 독립적으로 생성되므로 목록·상세 응답의 값과
> 같을 필요가 없다. 구현 착수 시 개정 원본을 먼저 대조할 것.
> 원본 페이지 ID가 새로 만들어졌다: `5f7e6b785ae383539152010222f18275`.

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [대기방 입장 및 상태 조회](https://app.notion.com/9e0776ebfd68837287e08186dbb4802c)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `ROOM-07` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `POST` |
| Path / Destination | `/api/v1/auction-rooms/{auctionId}/join` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 신희원 |
| 우선순위 | Medium |
| 연결 구분 | Front↔BE, BE↔Redis |
| 의존 대상 | Front, PostgreSQL, Redis, 경매 |
| 마지막 수정 | 2026-07-27 02:08:13Z |

## 요약

사용자의 방 입장 가능 여부를 확인하고 대기방 또는 라이브 진입 정보를 반환한다.

## 개요
사용자의 경매방 입장 가능 여부를 확인하고 현재 상태에 따라 대기방 또는 진행 중 라이브 진입 정보를 반환한다.
## Request
```javascript
POST /api/v1/auction-rooms/{auctionId}/join
Authorization: Bearer {accessToken}
```
### Path Variable
<table>
<tr>
<td>이름</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`auctionId`</td>
<td>Long</td>
<td>필수</td>
<td>입장할 경매방 ID</td>
</tr>
</table>
### Request Body
요청 본문 없음.
## Response
### 200 OK — 대기방
```json
{
  "auctionId": 100,
  "roomStatus": "WAITING",
  "scheduledAt": "2026-07-20T21:00:00+09:00",
  "permissions": {
    "chat": true,
    "bid": false,
    "prediction": false
  },
  "destinations": {
    "room": "/topic/auctions/100",
    "chat": "/topic/auctions/100/chat",
    "viewers": "/topic/auctions/{auctionId}/viewers"
  }
}
```
### 200 OK — 진행 중 입장
```json
{
  "auctionId": 100,
  "roomStatus": "LIVE",
  "permissions": {
    "chat": true,
    "bid": true,
    "prediction": true
  },
  "catchUpSummaryAvailable": true
}
```
## 검증 규칙
- 회원의 정지·차단 상태와 경매방 접근 제한을 확인한다.
- 방송 시작 전에는 `WAITING`, 판매자가 시작한 뒤에는 `LIVE` 상태로 반환한다.
- `scheduledAt`은 안내용이며 해당 시각 도달만으로 상태가 변경되지 않는다.
- 대기방에서는 입찰과 예측 베팅을 비활성화한다.
- 종료된 경매방에는 새로 입장할 수 없다.
- 동일 사용자의 중복 입장 요청은 접속자 수를 중복 증가시키지 않는다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>401</td>
<td>`UNAUTHORIZED`</td>
<td>인증 실패</td>
</tr>
<tr>
<td>403</td>
<td>`ROOM_ACCESS_DENIED`</td>
<td>회원 또는 방 정책상 입장할 수 없음</td>
</tr>
<tr>
<td>404</td>
<td>`AUCTION_ROOM_NOT_FOUND`</td>
<td>경매방이 존재하지 않음</td>
</tr>
<tr>
<td>409</td>
<td>`AUCTION_ALREADY_ENDED`</td>
<td>이미 종료된 경매방</td>
</tr>
</table>
## 처리 흐름
```plain text
인증 사용자 확인
→ 경매방과 접근 권한 조회
→ 현재 방 상태 판정
→ Redis 접속 상태를 멱등하게 등록
→ 상태별 권한과 구독 Destination 반환
```
## 후속 처리
- 판매자가 ROOM-05 방송 시작 API를 호출하면 `AUCTION_STARTED` 이벤트를 받아 전원 라이브 뷰로 전환한다.
- 진행 중 중간 입장자는 AI-03 요약을 별도로 조회할 수 있다.
- 대기방 채팅도 채팅 검열 정책을 적용한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [대기방 입장 및 상태 조회 원본](https://app.notion.com/9e0776ebfd68837287e08186dbb4802c)

