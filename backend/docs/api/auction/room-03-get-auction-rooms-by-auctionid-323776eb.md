# 경매방 상세 조회

> ⚠️ **이 사본은 2026-07-27 기준이라 최신이 아니다 (확인 2026-07-30).**
> 원본이 2026-07-29에 개정되어 응답 최상위에 **`serverTime`**(응답 생성 시점의 서버 시각,
> UTC 오프셋 포함 ISO 8601)이 추가됐다. 프론트는 기기 시각이 아니라 이 값으로 카운트다운을
> 계산한다. 구현 착수 시 아래 본문이 아니라 개정 원본을 먼저 대조할 것 —
> ROOM-02도 같은 이유로 5개 필드가 빠진 사본을 들고 있었다.
> 원본 페이지 ID가 새로 만들어졌다: `8f0e6b785ae383f28619011d4a903f8d`.

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [경매방 상세 조회](https://app.notion.com/323776ebfd6883aa9f2101c95331bc48)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `ROOM-03` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `GET` |
| Path / Destination | `/api/v1/auction-rooms/{auctionId}` |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Public |
| 담당자 | 신희원 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL, 경매 |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

상품 정보, 경매 조건, 판매자 정보와 현재 방 상태를 조회한다.

## 개요
경매방 입장 전 상품·판매자·경매 조건과 현재 방 상태를 조회한다.
## Request
```javascript
GET /api/v1/auction-rooms/{auctionId}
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
<td>조회할 경매방 ID</td>
</tr>
</table>
## Response
### 200 OK
```json
{
  "auctionId": 100,
  "title": "키크론 Q1 Pro 경매",
  "status": "WAITING",
  "reservePrice": 50000,
  "scheduledAt": "2026-07-21T20:00:00+09:00",
  "durationMinutes": 20,
  "viewerCount": 18,
  "product": {
    "productId": 501,
    "title": "키크론 Q1 Pro",
    "description": "상품 설명",
    "imageUrl": "https://cdn.example.com/products/501.png"
  },
  "seller": {
    "nickname": "판**",
    "rating": 4.8
  },
  "canEnter": true
}
```
## 검증 규칙
- 존재하고 공개 가능한 경매방만 조회한다.
- 삭제되거나 비공개 처리된 방은 반환하지 않는다.
- 경매 상태와 접근 정책에 따라 `canEnter`를 계산한다.
- 진행 중에도 개별 입찰 금액·순위·입찰자 식별 정보는 반환하지 않는다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_AUCTION_ID`</td>
<td>경매 ID 형식 오류</td>
</tr>
<tr>
<td>404</td>
<td>`AUCTION_NOT_FOUND`</td>
<td>경매방이 존재하지 않음</td>
</tr>
<tr>
<td>410</td>
<td>`AUCTION_DELETED`</td>
<td>삭제된 경매방</td>
</tr>
</table>
## 처리 흐름
```plain text
auctionId 검증
→ AuctionRoom과 Product 조회
→ 판매자 공개 정보 조회
→ 현재 방 상태와 입장 가능 여부 계산
→ 공개 가능한 상세 정보 반환
```
## 공개 원칙
비공개 비크리 방식에 따라 경매 종료 전에는 다른 사용자의 입찰 금액, 최고가, 2등가, 순위와 식별 정보를 노출하지 않는다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [경매방 상세 조회 원본](https://app.notion.com/323776ebfd6883aa9f2101c95331bc48)

