# 카테고리별 경매방 목록 조회

> 🚫 **폐기 (2026-07-30). 구현하지 않는다.**
>
> **「경매방 목록 조회」(ROOM-02, `GET /api/v1/auction-rooms`)가 이 계약을 완전히 포함한다.**
> 쿼리 파라미터가 `categoryId`·`status`·`size`·`cursor`로 같고 "카테고리를 선택하지 않으면 전체 조회"도
> 같다. 다른 것은 **경로뿐**(`/auctions` vs `/auction-rooms`)이고, ROOM-02 쪽에는 여기 없는
> `keyword`·`counts`·`serverTime`·`soldPrice`·`endedAt`이 더 있다.
>
> 같은 일을 하는 엔드포인트를 둘 두면 정렬·집계·커서 정책을 두 곳에서 맞춰야 하고, 한쪽만 고치는
> 순간 조용히 갈린다. 프론트도 `shared/api/rooms.ts`에서 `/auction-rooms`만 호출한다.
>
> ROOM-02는 구현 완료(S15P11A704-457, MR !181). **이 문서를 근거로 새 엔드포인트를 만들지 말 것** —
> 카테고리별 조회가 필요하면 `GET /api/v1/auction-rooms?categoryId=...`를 쓴다.
> 원본 Notion 페이지는 이 레포에서 고칠 수 없어 `상태: 확정`으로 남아 있다.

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

