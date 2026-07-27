# 서버 타이머 동기화

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [서버 타이머 동기화](https://app.notion.com/4ef776ebfd6883d79f7981c08d9942d9)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `BID-05` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 방송 |
| Method | `WS` |
| Path / Destination | `/topic/auctions/{auctionId}` |
| 상태 | 작성 중 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 김택림 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, 경매 |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 개요
클라이언트 로컬 시계와 무관하게 서버 기준 남은 시간을 표시하도록 시각 정보를 전달한다.
- **Destination**: `/topic/auctions/{auctionId}`
- **Event Type**: `TIME_SYNC`
## 메시지 예시
```json
{
  "type": "TIME_SYNC",
  "data": {
    "serverTime": "2026-07-20T21:12:44+09:00",
    "endAt": "2026-07-20T21:20:00+09:00",
    "status": "LIVE"
  }
}
```
## data 필드
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>설명</td>
</tr>
<tr>
<td>`serverTime`</td>
<td>DateTime</td>
<td>이벤트 생성 시점의 서버 시각</td>
</tr>
<tr>
<td>`endAt`</td>
<td>DateTime</td>
<td>현재 서버가 보유한 경매 마감 시각</td>
</tr>
<tr>
<td>`status`</td>
<td>String</td>
<td>현재 경매 상태</td>
</tr>
</table>
## 발생 시점
- WebSocket 구독 완료 직후
- 재연결 후
- 판매자 연장 직후
- 판매자 재접속 유예로 타이머가 일시정지 또는 재개된 직후
- 주기적 오차 보정 시
## 프론트 계산
```plain text
remainingMillis = endAt - serverTime
```
프론트는 매초 서버에 요청하지 않고 위 차이를 기준으로 로컬 카운트다운을 진행한다. 새로운 `TIME_SYNC` 또는 `AUCTION_EXTENDED` 이벤트가 오면 다시 계산한다.
## 주의사항
- Redis에서 남은 시간을 매초 감소시키지 않고 절대 시각 `endAt`을 저장한다.
- 화면의 타이머가 0이 되어도 프론트가 낙찰을 결정하지 않는다.
- 실제 입찰 접수와 마감 판정은 항상 서버 시각을 기준으로 한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [서버 타이머 동기화 원본](https://app.notion.com/4ef776ebfd6883d79f7981c08d9942d9)

