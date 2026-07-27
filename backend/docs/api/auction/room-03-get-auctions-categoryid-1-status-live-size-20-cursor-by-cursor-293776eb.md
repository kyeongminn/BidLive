# 카테고리별 경매방 목록 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [카테고리별 경매방 목록 조회](https://app.notion.com/293776ebfd6883a2ad218118355b52a0)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `ROOM-03` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `GET` |
| Path / Destination | `/api/v1/auctions?categoryId=1&status=LIVE&size=20&cursor={cursor}` |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | 미지정 |
| 담당자 | 신희원 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 비고

카테고리 기반으로 경매방 목록을 조회한다.

## API
```plain text
GET /api/v1/auctions?categoryId=1&status=LIVE&size=20&cursor={cursor}
```
카테고리를 선택하지 않으면 전체 경매방을 조회
```plain text
GET /api/v1/auctions?status=LIVE&size=20&cursor={cursor}
```
## Query Parameter
<table>
<tr>
<td>파라미터</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`categoryId`</td>
<td>선택</td>
<td>조회할 카테고리 ID</td>
</tr>
<tr>
<td>`status`</td>
<td>필수</td>
<td>경매 상태 필터</td>
</tr>
<tr>
<td>`size`</td>
<td>필수</td>
<td>조회 개수, 기본 20</td>
</tr>
<tr>
<td>`cursor`</td>
<td>필수</td>
<td>다음 페이지 조회용 커서</td>
</tr>
</table>
## Response
```plain text
{
  "items": [
    {
      "auctionId":100,
      "title":"키크론 Q1 Pro 경매",
      "thumbnailUrl":"https://cdn.example.com/auctions/100.jpg",
      "category": {
        "categoryId":1,
        "code":"ELECTRONICS",
        "name":"전자기기"
      },
      "reservePrice":50000,
      "status":"LIVE",
      "endAt":"2026-07-23T21:00:00+09:00",
      "viewerCount":23,
      "bidCount":7
    }
  ],
  "nextCursor":"opaque-cursor",
  "hasNext":true
}
```
## 주요 규칙
- `categoryId`가 없으면 전체 카테고리를 대상으로 조회한다.
- `categoryId`가 있으면 해당 카테고리의 경매만 조회한다.
- 비활성화된 경매나 삭제된 경매는 반환하지 않는다.
- 진행 중인 비공개 경매의 입찰 금액과 순위는 반환하지 않는다.
- 커서 기반 페이지네이션을 적용한다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CATEGORY_ID`</td>
<td>카테고리 ID 형식이 잘못됨</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_PAGE_SIZE`</td>
<td>조회 크기가 허용 범위를 벗어남</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CURSOR`</td>
<td>커서가 잘못되거나 만료됨</td>
</tr>
<tr>
<td>404</td>
<td>`CATEGORY_NOT_FOUND`</td>
<td>존재하지 않는 카테고리</td>
</tr>
<tr>
<td>503</td>
<td>`AUCTION_LIST_UNAVAILABLE`</td>
<td>경매방 목록 조회 실패</td>
</tr>
</table>

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [카테고리별 경매방 목록 조회 원본](https://app.notion.com/293776ebfd6883a2ad218118355b52a0)

