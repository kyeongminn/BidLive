# 경매 결과 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [경매 결과 조회](https://app.notion.com/800776ebfd6882868c4e81299cb97d39)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `DEAL-06, DEAL-08` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `GET` |
| Path / Destination | `/api/v1/auction-rooms/{auctionId}/result` |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Public |
| 담당자 | 신희원 |
| 구현 | ❌ **미구현** — 프론트 결과 화면은 아직 목이다 (`shared/api/results.ts`) (`2026-07-30` 확인) |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL, 경매 |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 요약

경매 종료 결과를 조회자 역할에 맞게 마스킹하여 반환하며 낙찰과 유찰 결과를 모두 처리한다.

## 비고

낙찰자·미낙찰자·예측자·관전자 역할 분기, 유찰 사유 분기

## 공통 Response
```json
{
  "auctionId": 100,
  "resultType": "SOLD",
  "viewerRole": "PREDICTOR",
  "winnerLabel": "김**",
  "finalPrice": 74000,
  "priceDecisionType": "SECOND_PRICE",
  "myBidSettlement": null,
  "myPredictionSettlement": {
    "predictionId": 701,
    "predictedPrice": 74000,
    "stakeAmount": 300,
    "result": "WON",
    "payoutAmount": 900
  },
  "bids": [],
  "predictionBands": []
}
```
## SOLD Response
```json
{
  "auctionId": 100,
  "resultType": "SOLD",
  "viewerRole": "WINNING_BIDDER",
  "winnerLabel": "나",
  "finalPrice": 74000,
  "priceDecisionType": "SECOND_PRICE",
  "myBidSettlement": {
    "result": "WON",
    "submittedAmount": 82000,
    "paymentAmount": 74000,
    "releasedAmount": 8000
  },
  "myPredictionSettlement": null,
  "bids": [],
  "predictionBands": []
}
```
## Prediction Response
```json
{
  "auctionId": 100,
  "resultType": "SOLD",
  "viewerRole": "PREDICTOR",
  "winnerLabel": "김**",
  "finalPrice": 74000,
  "priceDecisionType": "SECOND_PRICE",
  "myBidSettlement": null,
  "myPredictionSettlement": {
    "predictionId": 701,
    "predictedPrice": 74000,
    "stakeAmount": 300,
    "result": "WON",
    "payoutAmount": 900
  },
  "bids": [
    {
      "bidderLabel": "김**",
      "amount": 82000,
      "submittedAt": "2026-07-21T20:10:00+09:00"
    },
    {
      "bidderLabel": "박**",
      "amount": 74000,
      "submittedAt": "2026-07-21T20:08:00+09:00"
    }
  ],
  "predictionBands": [
    {
      "minPrice": 70000,
      "maxPrice": 74999,
      "participantCount": 5,
      "selectedByMe": true,
      "winningBand": true
    }
  ]
}
```
## Spectator Response
```json
{
  "auctionId": 100,
  "resultType": "SOLD",
  "viewerRole": "SPECTATOR",
  "winnerLabel": "김**",
  "finalPrice": 74000,
  "priceDecisionType": "SECOND_PRICE",
  "myBidSettlement": null,
  "myPredictionSettlement": null,
  "bids": [
    {
      "bidderLabel": "김**",
      "amount": 82000,
      "submittedAt": "2026-07-21T20:10:00+09:00"
    },
    {
      "bidderLabel": "박**",
      "amount": 74000,
      "submittedAt": "2026-07-21T20:08:00+09:00"
    }
  ],
  "predictionBands": []
}
```
## No-sale Response
```json
{
  "auctionId": 101,
  "resultType": "HOST_LEFT",
  "viewerRole": "PREDICTOR",
  "message": "판매자 이탈로 종료됐어요",
  "myBidSettlement": null,
  "myPredictionSettlement": {
    "result": "REFUNDED",
    "stakeAmount": 300,
    "refundAmount": 300
  }
}
```
## 종료 사유
<table>
<tr>
<td>종료 사유</td>
<td>입찰 홀드</td>
<td>예측 베팅</td>
<td>판매자 재등록 CTA</td>
</tr>
<tr>
<td>`NO_BID`</td>
<td>해제할 홀드 없음</td>
<td>전액 환불</td>
<td>표시</td>
</tr>
<tr>
<td>`HOST_LEFT`</td>
<td>전액 해제</td>
<td>전액 환불</td>
<td>표시</td>
</tr>
<tr>
<td>`FORCED`</td>
<td>라이브면 전액 해제, 대기방이면 해제할 홀드 없음</td>
<td>전액 환불</td>
<td>숨김</td>
</tr>
</table>
## 규칙
- 결과 확정 전에는 조회할 수 없다.
- 본인의 행만 `나`로 표시하며 다른 참여자는 서버가 마스킹한다.
- `NO_BID`는 해제할 입찰 홀드가 없음을 표시한다.
- `HOST_LEFT`·`FORCED`는 모든 입찰 홀드와 예측 스테이크를 환불한다.
- S-12 화면 이름을 “유찰·강제 종료 안내”로 사용한다.
- 강제 종료에서는 재등록 버튼 대신 운영 검토 안내를 표시한다.
- 참여자는 기존 화면 위 종료 오버레이를 본 뒤 S-12로 이동한다.
- 판매자는 콘솔 통보 모달을 확인한 뒤 S-12로 이동한다.
- `viewerRole`은 `SELLER | WINNING_BIDDER | LOSING_BIDDER | PREDICTOR | SPECTATOR` 중 하나다.
- 입찰 참여자의 개인 정산 정보는 `myBidSettlement`에 반환한다.
- 예측 참여자의 개인 정산 정보는 `myPredictionSettlement`에 반환한다.
- 관전자는 두 개인 정산 필드를 모두 `null`로 반환한다.
- 예측 성공 여부, 베팅 금액, 지급 금액은 본인 정보만 반환한다.
- `predictionBands`에는 종료 후 공개 가능한 집계 분포만 포함하고 다른 사용자의 개별 예측가는 반환하지 않는다.
- `canRelist`는 판매자에게만 의미가 있으며, 일반 참여자에게는 `false`로 반환하거나 필드를 생략한다.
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
<td>인증 정보가 없거나 유효하지 않음</td>
</tr>
<tr>
<td>403</td>
<td>`AUCTION_RESULT_ACCESS_DENIED`</td>
<td>해당 경매 결과를 조회할 권한이 없음</td>
</tr>
<tr>
<td>404</td>
<td>`AUCTION_NOT_FOUND`</td>
<td>경매가 존재하지 않음</td>
</tr>
<tr>
<td>409</td>
<td>`PREDICTION_RESULT_NOT_AVAILABLE`</td>
<td>경매가 종료되지 않았거나 입찰·예측 정산 결과가 아직 확정되지 않음</td>
</tr>
<tr>
<td>503</td>
<td>`AUCTION_RESULT_UNAVAILABLE`</td>
<td>경매 결과 또는 정산 정보 조회에 실패함</td>
</tr>
</table>

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [경매 결과 조회 원본](https://app.notion.com/800776ebfd6882868c4e81299cb97d39)

