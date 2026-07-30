# Access Token 재발급

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [Access Token 재발급](https://app.notion.com/1a0776ebfd68822893d2819e05291e6f)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `MEM-01` |
| 저장소 도메인 | `auth` |
| Notion 도메인 | 회원 |
| Method | `POST` |
| Path / Destination | `/api/v1/auth/refresh` |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Public |
| 담당자 | 신희원 |
| 구현 | ✅ **구현됨** — `AccessTokenRefreshController` (`2026-07-30` 확인) |
| 우선순위 | High |
| 연결 구분 | Front↔BE, BE 내부 |
| 의존 대상 | Front, Redis, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

HttpOnly 쿠키의 Refresh Token을 검증하고 새로운 Access Token을 발급한다.

## 비고

Request Body에 Refresh Token을 받지 않음

## 개요
브라우저가 자동 전송한 HttpOnly Refresh Token 쿠키를 검증하고 새로운 Access Token을 발급한다.
## Request
```javascript
POST /api/v1/auth/refresh
Cookie: refreshToken={refreshToken}
```
### Cookie
<table>
<tr>
<td>이름</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`refreshToken`</td>
<td>String</td>
<td>필수</td>
<td>로그인 시 HttpOnly 쿠키로 발급된 Refresh Token</td>
</tr>
</table>
### Request Body
요청 본문 없음. Refresh Token을 JSON Body나 Query Parameter로 전달하지 않는다.
## Response
### 200 OK
```json
{
  "tokenType": "Bearer",
  "accessToken": "eyJ...",
  "expiresIn": 1800
}
```
본 구현은 토큰 회전 정책을 적용하므로 새 Refresh Token 쿠키도 함께 발급한다.
## 검증 규칙
- Refresh Token의 서명과 만료 시간을 검증한다.
- 서버에 저장된 세션 또는 토큰 정보와 일치해야 한다.
- 토큰에 연결된 Member가 존재하고 사용 가능한 상태여야 한다.
- 토큰 회전 시 기존 Refresh Token은 폐기한다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>401</td>
<td>`REFRESH_TOKEN_MISSING`</td>
<td>Refresh Token 쿠키가 없음</td>
</tr>
<tr>
<td>401</td>
<td>`REFRESH_TOKEN_INVALID`</td>
<td>서명 또는 서버 저장값 검증 실패</td>
</tr>
<tr>
<td>401</td>
<td>`REFRESH_TOKEN_EXPIRED`</td>
<td>Refresh Token 만료</td>
</tr>
<tr>
<td>403</td>
<td>`MEMBER_UNAVAILABLE`</td>
<td>정지 또는 탈퇴 등 사용할 수 없는 회원</td>
</tr>
</table>
## 처리 흐름
```plain text
Refresh Token 쿠키 수신
→ 토큰 서명·만료 검증
→ 서버 세션 조회
→ 회원 상태 확인
→ 새 Access Token 발급
→ 기존 Refresh Token 폐기 및 새 Refresh Token 회전
→ 토큰 응답 반환
```

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [Access Token 재발급 원본](https://app.notion.com/1a0776ebfd68822893d2819e05291e6f)

