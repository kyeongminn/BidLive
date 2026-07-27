# 참여한 경매 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [참여한 경매 조회](https://app.notion.com/87d776ebfd68820dbcf98170ab485587)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `MEM-02` |
| 저장소 도메인 | `member` |
| Notion 도메인 | 경매 |
| Method | `GET` |
| Path / Destination | `/api/v1/members/me/auctions/participated` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 신희원 |
| 우선순위 | Medium |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL, 경매 |
| 마지막 수정 | 2026-07-27 02:08:13Z |

## 요약

로그인 사용자가 입찰 또는 예측으로 참여한 경매와 본인의 결과를 커서 기반으로 조회한다.

## 비고

낙찰 경매는 중복 방지를 위해 기본 제외

## 개요
로그인 사용자가 입찰 또는 예측 베팅으로 참여한 경매와 본인의 결과를 커서 기반으로 조회한다. 입찰과 예측 참여는 한 경매에서 상호 배타이므로 각 항목의 `participationType`은 하나만 가진다.
## Request
```javascript
GET /api/v1/members/me/auctions/participated?cursor={cursor}&size=8
Authorization: Bearer {accessToken}
```
## Query Parameter
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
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
<td>조회 개수. 기본 8, 최대 20</td>
</tr>
</table>
## Response
### 200 OK
```json
{
  "items": [
    {
      "auctionId": 101,
      "participationType": "BID",
      "productTitle": "헤드폰",
      "imageUrl": "https://cdn.example.com/products/headphone.jpg",
      "roomStatus": "ENDED",
      "resultType": "SOLD",
      "result": "LOST",
      "resultLabel": "미낙찰",
      "finalPrice": 74000,
      "myFinalBid": 61000,
      "holdReleasedAmount": 61000,
      "predictedPrice": null,
      "errorRate": null,
      "errorBand": null,
      "stakeAmount": null,
      "payoutAmount": null,
      "endedAt": "2026-07-20T20:40:00+09:00"
    },
    {
      "auctionId": 102,
      "participationType": "PREDICTION",
      "productTitle": "한정판 피규어",
      "imageUrl": "https://cdn.example.com/products/figure.jpg",
      "roomStatus": "ENDED",
      "resultType": "SOLD",
      "result": "HIT",
      "resultLabel": "예측 적중",
      "finalPrice": 74000,
      "myFinalBid": null,
      "holdReleasedAmount": null,
      "predictedPrice": 72000,
      "errorRate": 2.70,
      "errorBand": "WITHIN_3",
      "stakeAmount": 300,
      "payoutAmount": 900,
      "endedAt": "2026-07-19T21:30:00+09:00"
    },
    {
      "auctionId": 103,
      "participationType": "PREDICTION",
      "productTitle": "빈티지 앰프",
      "imageUrl": "https://cdn.example.com/products/amp.jpg",
      "roomStatus": "ENDED",
      "resultType": "NO_BID",
      "result": "REFUNDED",
      "resultLabel": "유찰 · 베팅 환불",
      "finalPrice": null,
      "myFinalBid": null,
      "holdReleasedAmount": null,
      "predictedPrice": 180000,
      "errorRate": null,
      "errorBand": null,
      "stakeAmount": 300,
      "payoutAmount": 300,
      "endedAt": "2026-07-18T20:00:00+09:00"
    }
  ],
  "nextCursor": "opaque-cursor",
  "hasNext": true
}
```
## 응답 필드
- `items`: 참여한 경매 목록. 결과가 없으면 빈 배열
- `participationType`: `BID` 또는 `PREDICTION`
- `roomStatus`: 현재 경매방 상태
- `resultType`: 경매 결과 타입. `SOLD`, `NO_BID`, `HOST_LEFT`, `FORCED`
- `result`: 본인 결과. 입찰은 `WON`, `LOST`, 예측은 `HIT`, `MISS`, `REFUNDED`
- `resultLabel`: 화면 표시용 결과 문구
- `finalPrice`: 실제 낙찰가. 유찰이면 `null`
- `myFinalBid`, `holdReleasedAmount`: 입찰 참여일 때만 값이 있고 예측 참여는 `null`
- `predictedPrice`, `errorRate`, `errorBand`, `stakeAmount`, `payoutAmount`: 예측 참여일 때만 값이 있고 입찰 참여는 `null`
- `errorBand`: `WITHIN_1`, `WITHIN_3`, `WITHIN_5`, `MISS`
- `nextCursor`, `hasNext`: 무한 스크롤용 커서 정보
## 규칙
- 입찰과 예측 참여는 같은 경매에서 상호 배타다.
- 최신 종료순으로 조회한다.
- 낙찰 받은 경매는 `낙찰 받은 경매` 탭과의 중복 방지를 위해 기본적으로 제외한다.
- 진행 중 참여 내역을 포함해야 한다면 `result`, `resultLabel`, 결과 관련 금액은 `null`로 반환한다.
- 유찰 또는 강제 종료로 예측이 환불되면 `result=REFUNDED`, `payoutAmount=stakeAmount`로 반환한다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CURSOR`</td>
<td>커서 형식 오류</td>
</tr>
<tr>
<td>401</td>
<td>`UNAUTHORIZED`</td>
<td>인증 실패</td>
</tr>
</table>

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [참여한 경매 조회 원본](https://app.notion.com/87d776ebfd68820dbcf98170ab485587)

