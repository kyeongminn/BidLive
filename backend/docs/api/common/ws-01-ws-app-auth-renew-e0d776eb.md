# 소켓 토큰 재인증

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [소켓 토큰 재인증](https://app.notion.com/e0d776ebfd6882fda07781cd534a683f)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `WS-01` |
| 저장소 도메인 | `common` |
| Notion 도메인 | 공통 |
| Method | `WS` |
| Path / Destination | `/app/auth/renew` |
| 상태 | 미지정 |
| 인증 | 불필요 |
| 공개 범위 | 미지정 |
| 담당자 | 김경민 |
| 우선순위 | High |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:14Z |

## 비고

토큰 만료 시 수신은 유지하고 발신만 차단한 뒤 재인증

> **WebSocket 재인증 명세** — 연결을 끊지 않고 동일 회원의 새 액세스 토큰으로 세션 만료 시각을 갱신한다.
## 호출 위치
```plain text
SEND /app/auth/renew
receipt:{clientReceiptId}
```
```json
{ "accessToken": "eyJhbGci..." }
```
## 처리 규칙
- 새 토큰의 서명·만료·회원 상태 검증
- 토큰의 `memberId`가 기존 세션 Principal과 일치해야 함
- 성공 시 `tokenExpiresAt`만 갱신하고 Principal과 STOMP 세션 ID는 유지
- 성공하면 요청한 `receipt`에 대한 STOMP `RECEIPT` 프레임 반환
- 실패하면 `/user/queue/errors`로 개인 오류를 보내며 기존 세션 권한을 확대하지 않음
- 여러 갱신 요청이 겹치면 가장 늦은 유효 만료 시각만 반영
## 실패 코드
<table>
<tr>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>`AUTH_RENEW_INVALID`</td>
<td>새 토큰이 유효하지 않음</td>
</tr>
<tr>
<td>`AUTH_PRINCIPAL_MISMATCH`</td>
<td>다른 회원의 토큰으로 갱신 시도</td>
</tr>
<tr>
<td>`AUTH_RENEW_EXPIRED`</td>
<td>새 토큰이 이미 만료됨</td>
</tr>
</table>
## 후속 처리
재인증 성공 후 차단됐던 SEND를 재시도한다. SUBSCRIBE를 다시 만들 필요는 없다.
## 필수 테스트
- 만료 전·후 정상 갱신
- 타인 토큰 차단
- 동시 갱신의 만료 시각 역전 방지
- 실패 시 기존 세션 Principal 불변
- RECEIPT와 개인 오류 경로 확인

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [소켓 토큰 재인증 원본](https://app.notion.com/e0d776ebfd6882fda07781cd534a683f)

