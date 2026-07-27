# 판매자 방송 연장

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [판매자 방송 연장](https://app.notion.com/408776ebfd6882e4971f815e0117ca96)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `BID-03` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 방송 |
| Method | `POST` |
| Path / Destination | `/api/v1/auctions/{auctionId}/extensions` |
| 상태 | 작성 중 |
| 인증 | 필요 |
| 공개 범위 | Seller |
| 담당자 | 김택림 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, 경매, Redis, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:15Z |

## 개요
판매자가 진행 중인 경매의 마감 시각을 5분 연장한다. 서버 시각을 기준으로 연장 가능 여부를 판정한다.
## Request
```javascript
POST /api/v1/auctions/{auctionId}/extensions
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
<td>연장할 경매 ID</td>
</tr>
</table>
### Request Body
요청 본문 없음. 연장 시간은 서버 정책상 항상 5분이다.
## Response
### 200 OK
```json
{
  "auctionId": 100,
  "previousEndAt": "2026-07-20T21:20:00+09:00",
  "endAt": "2026-07-20T21:25:00+09:00",
  "extensionCount": 2,
  "remainingExtensions": 1
}
```
## 검증 규칙
- 요청자가 해당 경매의 판매자인지 확인
- 경매 상태가 `LIVE`인지 확인
- 연장 횟수가 3회 미만인지 확인
- 서버 기준 남은 시간이 1분 이상인지 확인
- 동일 요청의 중복 처리를 방지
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
<td>`NOT_AUCTION_SELLER`</td>
<td>해당 경매의 판매자가 아님</td>
</tr>
<tr>
<td>404</td>
<td>`AUCTION_NOT_FOUND`</td>
<td>경매가 존재하지 않음</td>
</tr>
<tr>
<td>409</td>
<td>`AUCTION_NOT_LIVE`</td>
<td>진행 중인 LIVE 경매가 아님</td>
</tr>
<tr>
<td>409</td>
<td>`EXTENSION_LIMIT_EXCEEDED`</td>
<td>최대 연장 횟수 초과</td>
</tr>
<tr>
<td>409</td>
<td>`EXTENSION_TOO_LATE`</td>
<td>남은 시간이 1분 미만</td>
</tr>
</table>
## 후속 WebSocket 이벤트
```json
{
  "type": "AUCTION_EXTENDED",
  "data": {
    "endAt": "2026-07-20T21:25:00+09:00",
    "extensionCount": 2,
    "remainingExtensions": 1
  }
}
```
## 처리 흐름
```plain text
판매자 연장 요청
→ 판매자 권한 및 서버 시각 검증
→ Redis 마감 시각 원자적 갱신
→ RoomEvent 연장 이력 저장
→ AUCTION_EXTENDED 브로드캐스트
→ TIME_SYNC 이벤트를 함께 발행해 모든 클라이언트의 `endAt`을 즉시 보정
```

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [판매자 방송 연장 원본](https://app.notion.com/408776ebfd6882e4971f815e0117ca96)

