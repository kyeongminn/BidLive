# 경매 상태 스냅샷

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [경매 상태 스냅샷](https://app.notion.com/9b3776ebfd68824b839901c92d48ccda)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `WS-03` |
| 저장소 도메인 | `common` |
| Notion 도메인 | 공통 |
| Method | `GET` |
| Path / Destination | `/api/v1/auctions/{auctionId}/realtime-state` |
| 상태 | 미지정 |
| 인증 | 불필요 |
| 공개 범위 | 미지정 |
| 담당자 | 김경민 |
| 우선순위 | High |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 비고

서버 권위 스냅샷과 stateVersion으로 재접속 이벤트 누락·역전 방지

> **REST 스냅샷 명세** — 재접속·최초 입장 시 서버 권위 상태와 경매별 단조 증가 `stateVersion`을 반환한다.
## 호출 위치
```plain text
GET /api/v1/auctions/{auctionId}/realtime-state
```
## 처리 규칙
- 경매 상태·타이머와 `stateVersion`은 경매 도메인 조회 결과 사용
- `bidCount`, `bidParticipantCount`, `myBidAmount`, `myParticipationType`은 BE3 입찰·예측 참여 조회 포트에 위임
- `viewerCount`는 LIVE-03에서 만료 세션 정리 후 `ZCARD`
- `pinnedNotice`는 현재 고정 메시지 조회
- `amIMuted`는 Redis mute TTL 확인
- `myBidAmount`는 본인 값만 포함하며 미입찰이면 `null`
- `bidParticipantCount`는 입찰을 한 고유 회원 수이며 다중 입찰·상향 입찰은 한 명으로 집계
- `myParticipationType`은 `NONE | BID | PREDICTION` 중 하나이며, 입찰·예측 베팅 상호 배타 상태를 재접속 후 복원하는 데 사용
- 실시간 예측 분포와 타인 입찰 금액은 포함하지 않음
## 결과 예시
```json
{
  "stateVersion": 184,
  "auctionStatus": "LIVE",
  "endAt": "2026-07-20T21:15:00+09:00",
  "remainingSeconds": 431,
  "extendCount": 1,
  "bidCount": 7,
  "bidParticipantCount": 5,
  "viewerCount": 23,
  "myBidAmount": 52000,
  "myPredictedPrice": null,
  "myStakeAmount": null,
  "myParticipationType": "BID",
  "pinnedNotice": { "messageId": "01J8...", "content": "택배비 포함가입니다" },
  "amIMuted": false
}
```
## 재접속 순서
1. STOMP SUBSCRIBE에 `receipt`를 넣고 RECEIPT 수신 전 이벤트를 버퍼링한다.
2. 스냅샷을 조회한다.
3. 버퍼에서 `event.stateVersion <= snapshot.stateVersion`인 이벤트는 폐기한다.
4. 더 큰 버전만 오름차순 적용하고 이후 실시간 이벤트를 처리한다.
5. 버전이 연속되지 않거나 역전되면 화면에 추측 적용하지 않고 스냅샷을 다시 조회한다.
> 상태 변경 WebSocket 이벤트는 경매별 `stateVersion`을 포함해야 하며, 이 필드는 BE3 이벤트 계약과 함께 확정한다.
## 실패 코드
<table>
<tr>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>`AUCTION_NOT_FOUND`</td>
<td>경매 없음</td>
</tr>
<tr>
<td>`AUCTION_STATE_UNAVAILABLE`</td>
<td>필수 상태 저장소 조회 실패</td>
</tr>
</table>
## 필수 테스트
- 스냅샷과 구독 사이 이벤트 누락 방지
- 연속·중복·역전·누락 버전 처리
- 미입찰 `myBidAmount=null`
- 입찰·예측 미참여 `myParticipationType=NONE`
- 입찰 참여자 수의 고유 회원 집계와 상향 입찰 중복 제거
- 타인 입찰가와 `prediction.buckets` 미노출
- 만료된 접속 세션 제외

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [경매 상태 스냅샷 원본](https://app.notion.com/9b3776ebfd68824b839901c92d48ccda)

