# LLM 비동기 문맥 판정

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [LLM 비동기 문맥 판정](https://app.notion.com/d3b776ebfd6883bbb99181d7dde4c02d)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `AI-05` |
| 저장소 도메인 | `chat` |
| Notion 도메인 | AI |
| Method | `INTERNAL` |
| Path / Destination | 내부 처리 |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Internal |
| 담당자 | 김경민 |
| 우선순위 | Medium |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 비고

messageId 멱등 판정; timeout·지수 백오프·최대 3회·DLQ 정책

> **비동기 LLM 처리 명세** — 이미 송출된 채팅을 문맥 판정하며 실시간 전송 트랜잭션과 분리한다.
## 입력
```json
{
  "auctionId": 100,
  "messageId": "01J8W3P2N9KQ4T",
  "memberId": 7,
  "filteredContent": "따로 연락하면 싸게 드려요",
  "isQuestion": false
}
```
## 처리 규칙
- `messageId`를 멱등 키로 사용해 같은 판정을 한 번만 반영
- 외부 LLM에는 CHAT-03을 거친 `filteredContent`만 전달하고 평문 연락처·계좌 및 감사 로그 원문은 전달하지 않음
- 전체 채팅은 외부 거래·연락 유도, 질문은 중복·비질문을 추가 판정
- 외부 API timeout은 설정값, 재시도는 최대 3회 지수 백오프+jitter
- 재시도 종료 후 DLQ에 `messageId`, 오류 코드, 시도 횟수만 저장; 원문은 DLQ 로그에 남기지 않음
- 동일 메시지의 늦은 응답은 이미 확정된 판정 상태를 덮어쓰지 않음
- 위반 기준과 mute 시간은 설정값으로 관리
- LLM 최종 실패 시 CHAT-03 결과만 유지하고 채팅을 삭제하지 않음
## 결과 처리
- 위반: 사용자에게 `MODERATION_WARNING`
- 누적 기준 초과: Redis `bidlive:chat:{auctionId}:mute:{memberId}` TTL 설정 후 `CHAT_MUTED`
- 질문 중복·비질문: `PENDING→FILTERED`, 호스트에게 `QUESTION_REMOVED(reason=FILTERED)`
## 실패 코드
<table>
<tr>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>`LLM_TIMEOUT`</td>
<td>timeout</td>
</tr>
<tr>
<td>`LLM_RESPONSE_INVALID`</td>
<td>스키마 불일치</td>
</tr>
<tr>
<td>`LLM_RETRY_EXHAUSTED`</td>
<td>최대 재시도 종료</td>
</tr>
</table>
## 필수 테스트
- 정상·외부 거래·중복 질문·비질문
- 동일 messageId 중복 소비
- timeout 재시도와 DLQ
- 늦은 응답 상태 역전 방지
- LLM 장애가 채팅 경로에 영향 없음

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [LLM 비동기 문맥 판정 원본](https://app.notion.com/d3b776ebfd6883bbb99181d7dde4c02d)

