# PREDICTION_SETTLED

> Notion WebSocket 이벤트 명세에서 동기화한 로컬 이벤트 계약이다.  
> 원본: [PREDICTION_SETTLED](https://app.notion.com/e03776ebfd68831d90d2818a20c15517)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| Event Type | `PREDICTION_SETTLED` |
| 저장소 도메인 | `prediction` |
| 연관 기능 ID | `PRED-03` |
| Destination | `/topic/auctions/{auctionId}` |
| 수신 대상 | 경매방 전체 |
| 상태 | 확정 |
| 우선순위 | Medium |
| 발생 시점 | 예측 베팅 정산 배치가 완료되었을 때 |
| data 필드 | 없음 (`{}`) |

## 설명

예측 결과·지갑·점수·등급·뱃지 반영이 완료되었음을 경매방 전체에 알린다.
집계 결과는 수신 후 PRED-02 예측 결과 조회 API로 확인한다.

## Payload

```json
{
  "type": "PREDICTION_SETTLED",
  "data": {}
}
```

## 처리 규칙

- 정산 트랜잭션이 커밋된 후 발행한다.
- 정산 트랜잭션이 롤백되면 발행하지 않는다.
- `auctionId`는 Destination에 포함되므로 메시지 본문에서 제외한다.
- 적중 구간, 참여 인원과 지급 합계는 이벤트에 포함하지 않는다.
- 클라이언트는 이벤트를 수신하면
  `GET /api/v1/auctions/{auctionId}/prediction-results`를 호출한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [PREDICTION_SETTLED 원본](https://app.notion.com/e03776ebfd68831d90d2818a20c15517)

