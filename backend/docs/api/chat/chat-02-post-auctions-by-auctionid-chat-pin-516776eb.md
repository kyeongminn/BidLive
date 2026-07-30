# 고정 공지 등록·교체

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [고정 공지 등록·교체](https://app.notion.com/516776ebfd688271b70801cb277192b4)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `CHAT-02` |
| 저장소 도메인 | `chat` |
| Notion 도메인 | 채팅 |
| Method | `POST` |
| Path / Destination | `/api/v1/auctions/{auctionId}/chat/pin` |
| 상태 | 확정 |
| 인증 | 필요 — Access Token |
| 공개 범위 | 미지정 |
| 담당자 | 김경민 |
| 우선순위 | Medium |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:13Z |

## 비고

기존 공지를 교체하고 WS-03 스냅샷에 포함

> **REST 명세** — 호스트가 같은 경매의 채팅 한 건을 상단 공지로 등록하거나 교체한다.
## 호출 위치
```plain text
POST /api/v1/auctions/{auctionId}/chat/pin
```
## 입력
```json
{ "messageId": "01J8W3P2N9KQ4T" }
```
## 처리 규칙
- 요청자와 경매 `hostId` 일치
- 메시지가 같은 경매에 속하고 삭제되지 않았는지 확인
- 현재 공지와 같으면 멱등 성공
- `chat_message.is_pinned`를 고정 공지 source of truth로 사용
- 경매별 PostgreSQL transaction advisory lock으로 등록·교체를 직렬화해 방당 최대 한 건을 보장
- 대상 메시지를 고정하면서 기존 고정 메시지를 같은 트랜잭션에서 해제
- 커밋 후 `NOTICE_PINNED`를 채팅 토픽에 송출
## 결과
```json
{ "messageId": "01J8W3P2N9KQ4T", "content": "택배비 포함가입니다" }
```
## 실패 코드
<table>
<tr>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>`NOT_AUCTION_HOST`</td>
<td>호스트가 아님</td>
</tr>
<tr>
<td>`MESSAGE_NOT_FOUND`</td>
<td>없거나 다른 경매의 메시지</td>
</tr>
</table>
## 필수 테스트
- 최초 등록·다른 메시지로 교체
- 같은 메시지 중복 등록 멱등성
- 비호스트와 타 경매 메시지 차단
- WS-03 pinnedNotice 반영

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [고정 공지 등록·교체 원본](https://app.notion.com/516776ebfd688271b70801cb277192b4)

