# 운영 강제 종료

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [운영 강제 종료](https://app.notion.com/0c1776ebfd6882578c4a01f5efe90445)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `DEAL-09` |
| 저장소 도메인 | `auction` |
| Notion 도메인 | 경매 |
| Method | `POST` |
| Path / Destination | `/api/v1/admin/auctions/{auctionId}/force-end` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | Admin |
| 담당자 | 신희원 |
| 구현 | ❌ **미구현** — 관리자 강제 종료. 대응 화면도 없다 (`2026-07-30` 확인) |
| 우선순위 | Medium |
| 연결 구분 | Front↔BE, BE↔BE, BE↔Redis, BE 내부 |
| 의존 대상 | 경매, 포인트, Redis, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:13Z |

## 요약

운영자가 대기방 또는 라이브 경매를 강제 종료하고 입력 차단·홀드 해제·예측 포인트 환급을 처리한다.

```plain text
POST /api/v1/admin/auctions/{auctionId}/force-end
Authorization: Bearer {adminAccessToken}
```
<table>
<tr>
<td>속성</td>
<td>권장 내용</td>
</tr>
<tr>
<td>도메인</td>
<td>경매</td>
</tr>
<tr>
<td>권한 범위</td>
<td>Admin</td>
</tr>
<tr>
<td>연결 구분</td>
<td>Front↔BE, BE↔BE, BE↔Redis, BE 내부</td>
</tr>
<tr>
<td>우선순위</td>
<td>Medium</td>
</tr>
<tr>
<td>상태</td>
<td>검토 중</td>
</tr>
</table>
요청 예시:
```plain text
{
  "reason": "POLICY_VIOLATION",
  "adminNote": "금지 품목 신고 확인"
}
```
성공 응답 예시:
```plain text
{
  "auctionId": 100,
  "status": "ENDED",
  "resultType": "FORCED",
  "endedAt": "2026-07-22T15:00:00+09:00"
}
```
처리 규칙:
- `WAITING`, `LIVE` 상태의 경매만 강제 종료할 수 있다.
- 입찰·예측·채팅 입력을 차단한다.
- 기존 입찰 보류금과 예측 포인트를 환급한다.
- 방송 및 경매 타이머를 종료한다.
- 일반 낙찰 처리와 강제 종료가 동시에 진행되지 않게 한다.
- 동일 요청이 반복돼도 중복 환급하지 않는다.
---
- `auction_room.status`: 최종적으로 `ENDED`
- `auction_result.result_status`: `CANCELLED`
- `auction_result.termination_reason`: `FORCED`

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [운영 강제 종료 원본](https://app.notion.com/0c1776ebfd6882578c4a01f5efe90445)

