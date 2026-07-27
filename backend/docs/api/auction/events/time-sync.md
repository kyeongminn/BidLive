# TIME_SYNC

> Notion WebSocket 이벤트 명세에서 동기화한 로컬 이벤트 계약이다.  
> 원본: [TIME_SYNC](https://app.notion.com/bfd776ebfd6883b38b8301492822139b)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| Event Type | `TIME_SYNC` |
| 저장소 도메인 | `auction` |
| 연관 기능 ID | `BID-05` |
| Destination | `/topic/auctions/{auctionId}` |
| 수신 대상 | 경매방 전체 |
| 상태 | 작성 중 |
| 우선순위 | High |
| 발생 시점 | 최초 입장, 재연결, 연장 또는 주기적 시간 보정 시 |
| data 필드 | serverTime, endAt |

## 설명

서버 기준 시각과 마감 시각을 전달해 클라이언트 타이머 오차를 보정한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [TIME_SYNC 원본](https://app.notion.com/bfd776ebfd6883b38b8301492822139b)

