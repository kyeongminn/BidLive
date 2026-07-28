# AUCTION_PAUSED

> Notion WebSocket 이벤트 명세에서 동기화한 로컬 이벤트 계약이다.  
> 원본: [AUCTION_PAUSED](https://app.notion.com/f60776ebfd688267a6c6013c9bc74aed)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| Event Type | `AUCTION_PAUSED` |
| 저장소 도메인 | `auction` |
| 연관 기능 ID | `BID-05` |
| Destination | `/topic/auctions/{auctionId}` |
| 수신 대상 | 경매방 전체 |
| 상태 | 확정 |
| 우선순위 | Medium |
| 발생 시점 | 판매자의 연결이 끊어져 경매가 일시정지되었을 때 |
| data 필드 | pausedAt, graceEndAt, reason |

## 설명

판매자 재접속 유예 시간과 일시정지 상태를 표시한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [AUCTION_PAUSED 원본](https://app.notion.com/f60776ebfd688267a6c6013c9bc74aed)

