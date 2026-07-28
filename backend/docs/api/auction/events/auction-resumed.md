# AUCTION_RESUMED

> Notion WebSocket 이벤트 명세에서 동기화한 로컬 이벤트 계약이다.  
> 원본: [AUCTION_RESUMED](https://app.notion.com/b45776ebfd6882cb888101c6fbfca52d)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| Event Type | `AUCTION_RESUMED` |
| 저장소 도메인 | `auction` |
| 연관 기능 ID | `BID-05` |
| Destination | `/topic/auctions/{auctionId}` |
| 수신 대상 | 경매방 전체 |
| 상태 | 확정 |
| 우선순위 | Medium |
| 발생 시점 | 판매자가 유예 시간 안에 재접속했을 때 |
| data 필드 | resumedAt, endAt |

## 설명

경매를 재개하고 변경된 마감 시각을 동기화한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [AUCTION_RESUMED 원본](https://app.notion.com/b45776ebfd6882cb888101c6fbfca52d)

