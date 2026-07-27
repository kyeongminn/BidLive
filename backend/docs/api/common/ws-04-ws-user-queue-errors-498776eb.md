# WS 에러 수신

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [WS 에러 수신](https://app.notion.com/498776ebfd6883dea43001e47aa207fd)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `WS-04` |
| 저장소 도메인 | `common` |
| Notion 도메인 | 공통 |
| Method | `WS` |
| Path / Destination | `/user/queue/errors` |
| 상태 | 미지정 |
| 인증 | 불필요 |
| 공개 범위 | 미지정 |
| 담당자 | 김경민 |
| 우선순위 | High |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 비고

SEND·SUBSCRIBE 처리 실패를 요청자 개인 큐로 회신

> **공통 오류 채널 명세** — WebSocket 요청 처리 실패를 요청자에게만 전달한다.
## 구독 위치
```plain text
SUB /user/queue/errors
```
## 결과 예시
```json
{
  "type": "ERROR",
  "data": {
    "code": "SUBSCRIPTION_DENIED",
    "message": "해당 토픽을 구독할 권한이 없습니다.",
    "refDestination": "/topic/auctions/100/questions",
    "correlationId": "client-message-or-receipt-id"
  }
}
```
## 처리 규칙
- 사용자 개인 큐에만 전송하고 공용 토픽에는 게시하지 않음
- 공통 `{type, data}` 봉투 사용
- `code`는 기능별 실패 코드와 일치
- `refDestination`과 가능한 경우 `correlationId`로 실패 요청 식별
- 채팅 SEND 실패의 `correlationId`는 `clientMessageId`, 일반 SEND·SUBSCRIBE 실패는 요청의 correlation ID 또는 STOMP `receipt` ID 사용
- 요청 식별자를 확보할 수 없는 서버 내부 오류는 `correlationId=null` 허용
- 내부 예외명·스택 트레이스·토큰·개인정보는 포함하지 않음
- 사용자 메시지는 안전한 고정 문구를 사용하고 상세 원인은 서버 로그에만 남김
## 대표 코드
<table>
<tr>
<td>코드</td>
<td>발생 기능</td>
</tr>
<tr>
<td>`AUTH_EXPIRED`</td>
<td>WS-01</td>
</tr>
<tr>
<td>`SUBSCRIPTION_DENIED`</td>
<td>WS-02</td>
</tr>
<tr>
<td>`CHAT_MUTED`</td>
<td>CHAT-01</td>
</tr>
<tr>
<td>`SLOW_MODE_LIMIT`</td>
<td>CHAT-04</td>
</tr>
</table>
## 필수 테스트
- 요청자에게만 전달
- correlationId·Destination 정확성
- 내부 정보 미노출
- 오류 후 연결 유지와 재시도

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [WS 에러 수신 원본](https://app.notion.com/498776ebfd6883dea43001e47aa207fd)

