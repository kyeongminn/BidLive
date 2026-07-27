# 경매방 목록 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [경매방 목록 조회](https://app.notion.com/98a776ebfd6883ffafb6819a269d029a)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `ROOM-02` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `GET` |
| Path / Destination | `/api/v1/auction-rooms` |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Public |
| 담당자 | 신희원 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL, 경매 |
| 마지막 수정 | 2026-07-27 02:08:14Z |

## 요약

진행 중·대기·종료 탭과 카테고리·검색 조건으로 경매방을 무한 스크롤 조회하며 상태별 정렬 정책을 적용한다.

## 비고

기본 8건, LIVE는 마감 임박순, WAITING은 예정 시각순, ENDED는 종료 최신순

## 개요
진행 중·예정·종료 상태와 카테고리·검색어 조건으로 경매방 목록을 조회한다. 각 방 카드에 공개 하한가, 누적 입찰 건수, 예측 베팅 참여 인원을 포함하며 커서 기반 페이징을 사용한다.
## Request
```javascript
GET /api/v1/auction-rooms?status=LIVE&categoryId=12&keyword=키보드&cursor={cursor}&size=8
```
### Query Parameter
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`status`</td>
<td>Enum</td>
<td>선택</td>
<td>`WAITING`, `LIVE`, `ENDED` 경매 상태</td>
</tr>
<tr>
<td>`categoryId`</td>
<td>Long</td>
<td>선택</td>
<td>상품 카테고리 ID</td>
</tr>
<tr>
<td>`keyword`</td>
<td>String</td>
<td>선택</td>
<td>경매방 제목 또는 상품명 검색어</td>
</tr>
<tr>
<td>`cursor`</td>
<td>String</td>
<td>선택</td>
<td>이전 응답의 `nextCursor`. 최초 조회 시 생략</td>
</tr>
<tr>
<td>`size`</td>
<td>Integer</td>
<td>선택</td>
<td>무한 스크롤 1회 조회 개수. 기본 8, 최대 20</td>
</tr>
</table>
## Response
### 200 OK
```json
{
  "items": [
    {
      "auctionId": 100,
      "title": "키크론 Q1 Pro 경매",
      "thumbnailUrl": "https://cdn.example.com/products/501.png",
      "sellerNickname": "서연***",
      "reservePrice": 50000,
      "bidCount": 7,
      "predictionParticipantCount": 15,
      "scheduledAt": "2026-07-21T20:00:00+09:00",
      "endAt": "2026-07-21T20:15:00+09:00",
      "status": "LIVE",
      "viewerCount": 18
    }
  ],
  "nextCursor": "opaque-cursor",
  "hasNext": true
}
```
## 검증 규칙
- 지원하는 상태값과 존재하는 카테고리만 조회할 수 있다.
- `size`는 서버가 허용한 범위로 제한한다.
- 비로그인 사용자도 공개 경매방 목록을 조회할 수 있다.
- 진행 중에도 입찰 금액, 최고가, 2등가와 입찰자 정보는 반환하지 않는다.
- `LIVE`는 `endAt` 오름차순, `WAITING`은 `scheduledAt` 오름차순, `ENDED`는 `endedAt` 내림차순으로 정렬한다.
- 남은 시간 3분 이내 강조 표시는 응답의 `endAt`을 기준으로 프론트가 처리한다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_AUCTION_STATUS`</td>
<td>지원하지 않는 상태 필터</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CURSOR`</td>
<td>커서 형식 오류</td>
</tr>
<tr>
<td>404</td>
<td>`CATEGORY_NOT_FOUND`</td>
<td>카테고리가 존재하지 않음</td>
</tr>
</table>
## 처리 흐름
```plain text
조회 조건 검증
→ cursor 디코딩
→ 조건에 맞는 경매방 size+1건 조회
→ Redis 또는 집계 저장소에서 입찰 건수·예측 참여 인원·시청자 수 결합
→ nextCursor와 hasNext 계산
→ 공개 가능한 목록 정보 반환
```
## 공개 원칙
경매 진행 중에는 공개 하한가, 누적 입찰 건수, 예측 베팅 참여 인원, 시청자 수와 같은 집계 정보만 공개할 수 있다. 개별 입찰 금액, 최고가, 2등가, 예측 금액과 참여자 식별 정보는 종료 전까지 공개하지 않는다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [경매방 목록 조회 원본](https://app.notion.com/98a776ebfd6883ffafb6819a269d029a)

