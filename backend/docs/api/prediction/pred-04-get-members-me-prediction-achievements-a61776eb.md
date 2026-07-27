# 명예 뱃지/등급 점수

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [명예 뱃지/등급 점수](https://app.notion.com/a61776ebfd68838ab870811edfc3f173)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `PRED-04` |
| 저장소 도메인 | `prediction` |
| Notion 도메인 | 예측 |
| Method | `GET` |
| Path / Destination | `/api/v1/members/me/prediction-achievements` |
| 상태 | 작성 중 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 김택림 |
| 우선순위 | Low |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 개요
로그인 사용자의 예측 베팅 적중 이력과 명예 뱃지·등급 점수를 조회한다.
## Request
```javascript
GET /api/v1/members/me/prediction-achievements
Authorization: Bearer {accessToken}
```
## Response
### 200 OK
```json
{
  "memberId": 25,
  "predictionCount": 18,
  "hitCount": 7,
  "hitRate": 38.9,
  "totalStakedPoints": 9200,
  "totalRewardPoints": 13400,
  "grade": {
    "code": "ORACLE_2",
    "name": "시세 예언자 II",
    "score": 720
  },
  "badges": [
    {
      "badgeCode": "FIRST_HIT",
      "name": "첫 적중",
      "earnedAt": "2026-07-20T21:30:00+09:00"
    }
  ]
}
```
## 응답 필드
- `hitRate`: `hitCount / predictionCount × 100`, 소수점 한 자리
- `totalStakedPoints`: 누적 사용 베팅 포인트
- `totalRewardPoints`: 누적 배당 포인트
- `grade`: 적중 이력 기반 명예 등급
- `badges`: 획득한 명예 뱃지 목록
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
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
</table>
## 구현 메모
P2 기능이다. 등급·뱃지 계산은 PRED-03 정산 완료 시 갱신하고 이 API는 조회만 담당하도록 분리한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [명예 뱃지/등급 점수 원본](https://app.notion.com/a61776ebfd68838ab870811edfc3f173)

