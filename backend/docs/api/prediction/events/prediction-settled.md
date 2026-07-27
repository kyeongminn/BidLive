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
| 상태 | 작성 중 |
| 우선순위 | Medium |
| 발생 시점 | 예측 베팅 정산 배치가 완료되었을 때 |
| data 필드 | winningBucket, totalPool |

## 설명

적중 구간과 전체 베팅 풀의 정산 완료를 알린다. 개인별 배당 결과는 별도 조회 API에서 제공한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [PREDICTION_SETTLED 원본](https://app.notion.com/e03776ebfd68831d90d2818a20c15517)

