# 라이브 스트리밍 방송 종료

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [라이브 스트리밍 방송 종료](https://app.notion.com/502776ebfd6883a9a46701a379a2baa8)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `LIVE-02` |
| 저장소 도메인 | `media` |
| Notion 도메인 | 방송 |
| Method | `POST` |
| Path / Destination | `/api/v1/rooms/{roomId}/live/end` |
| 상태 | 미지정 |
| 인증 | 필요 |
| 공개 범위 | Seller |
| 담당자 | 이연주 |
| 우선순위 | High |
| 연결 구분 | Front↔BE, BE↔BE |
| 의존 대상 | Front, 경매, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

판매자가 라이브 방송을 종료하고 미디어 세션과 방 상태를 정리한다.

## 비고

세션 종료 및 상태 변경 (P0)

## 개요
판매자가 진행 중인 라이브 방송을 종료하고 OpenVidu 세션 및 경매방의 방송 상태를 정리한다.
## Request
```javascript
POST /api/v1/rooms/{roomId}/live/end
Authorization: Bearer {accessToken}
```
## Response
### 204 No Content
응답 본문 없이 방송 종료 완료를 반환한다.
## 검증 규칙
- 인증 사용자가 해당 방의 판매자여야 한다.
- 이미 종료된 방송에 대한 중복 요청은 멱등하게 처리할지 정책을 확정해야 한다.
- 경매 정산과 방송 종료의 실행 순서 및 실패 보상 정책을 함께 정의해야 한다.
## 처리 흐름
```plain text
판매자 권한 및 방 상태 확인
→ OpenVidu 세션 종료
→ 방송 상태 변경 및 종료 시각 저장
→ 종료 결과 반환
```
## 확인 필요
- 방송 종료와 경매 종료를 같은 트랜잭션 경계로 볼지 결정
- OpenVidu 종료 실패 시 재시도 및 상태 복구 정책 결정

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [라이브 스트리밍 방송 종료 원본](https://app.notion.com/502776ebfd6883a9a46701a379a2baa8)

