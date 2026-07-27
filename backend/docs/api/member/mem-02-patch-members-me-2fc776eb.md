# 내 프로필 수정

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [내 프로필 수정](https://app.notion.com/2fc776ebfd68837881d4019d605f20d7)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `MEM-02` |
| 저장소 도메인 | `member` |
| Notion 도메인 | 회원 |
| Method | `PATCH` |
| Path / Destination | `/api/v1/members/me` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 신희원 |
| 우선순위 | Medium |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

로그인 사용자의 닉네임과 프로필 이미지를 수정한다.

## 개요
로그인 사용자의 닉네임과 프로필 이미지를 수정한다. 신규 OAuth 회원의 최초 프로필 설정에도 동일 API를 재사용하며, 변경하지 않는 필드는 요청에서 생략할 수 있다.
## Request
```javascript
PATCH /api/v1/members/me
Authorization: Bearer {accessToken}
Content-Type: application/json
```
```json
{
  "nickname": "새닉네임"
}
```
### Request Body
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`nickname`</td>
<td>String</td>
<td>필수</td>
<td>변경할 서비스 닉네임</td>
</tr>
</table>
## Response
### 200 OK
```json
{
  "memberId": 25,
  "nickname": "새닉네임",
  "onboardingRequired": false,
  "updatedAt": "2026-07-20T21:30:00+09:00"
}
```
## 검증 규칙
- 요청 Body에는 최소 한 개 이상의 수정 필드가 있어야 한다.
- 닉네임 길이·허용 문자·금칙어 정책을 검증한다.
- 다른 회원이 사용하는 닉네임으로 변경할 수 없다.
- 최초 프로필 설정에서는 `nickname`이 필수이며, 저장 완료 후 온보딩이 종료된다.
- 닉네임 중복 확인 API를 먼저 호출했더라도 저장 시 중복 검사를 다시 수행한다.
- 정규화 닉네임에 DB 유니크 제약을 적용해 동시 요청을 최종 차단한다.
- Access Token의 `memberId`를 기준으로 본인 프로필만 수정한다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`EMPTY_UPDATE_REQUEST`</td>
<td>수정할 필드가 없음</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_NICKNAME`</td>
<td>닉네임 형식 또는 금칙어 오류</td>
</tr>
<tr>
<td>401</td>
<td>`UNAUTHORIZED`</td>
<td>인증 실패</td>
</tr>
<tr>
<td>404</td>
<td>`MEMBER_NOT_FOUND`</td>
<td>회원이 존재하지 않음</td>
</tr>
<tr>
<td>409</td>
<td>`NICKNAME_ALREADY_EXISTS`</td>
<td>이미 사용 중인 닉네임</td>
</tr>
</table>
## 처리 흐름
```plain text
인증 사용자 확인
→ Request Body 검증
→ 최초 설정 여부 확인
→ 닉네임 정규화·중복·금칙어 검사
→ Member 프로필 수정
→ onboardingRequired 재계산
→ 수정된 프로필 반환
```

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [내 프로필 수정 원본](https://app.notion.com/2fc776ebfd68837881d4019d605f20d7)

