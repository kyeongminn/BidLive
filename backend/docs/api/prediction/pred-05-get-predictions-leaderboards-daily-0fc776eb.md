# 일일 낙찰가 예측 리더보드 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [일일 낙찰가 예측 리더보드 조회](https://app.notion.com/0fc776ebfd68824a851a014f870dfe96)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `PRED-05` |
| 저장소 도메인 | `prediction` |
| Notion 도메인 | 예측 |
| Method | `GET` |
| Path / Destination | `/api/v1/predictions/leaderboards/daily` |
| 상태 | 작성 중 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 김택림 |
| 우선순위 | Low |
| 연결 구분 | Front↔BE, BE↔Redis |
| 의존 대상 | Front, PostgreSQL, Redis |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 요약

당일 정산된 예측의 배당률을 기준으로 전체 순위와 로그인 사용자의 순위를 조회한다.

## 비고

홈은 size=10, 마이페이지는 커서 페이지 조회

### 요청
```plain text
GET /api/v1/predictions/leaderboards/daily?date=2026-07-22&size=20&cursor={cursor}
Authorization: Bearer {accessToken}
```
<table>
<tr>
<td>파라미터</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`date`</td>
<td>선택</td>
<td>기본값은 Asia/Seoul 기준 오늘</td>
</tr>
<tr>
<td>`size`</td>
<td>선택</td>
<td>기본 20, 최대 100</td>
</tr>
<tr>
<td>`cursor`</td>
<td>선택</td>
<td>다음 페이지용 불투명 커서</td>
</tr>
</table>
### 응답
```plain text
{
  "rankingDate": "2026-07-22",
  "calculatedAt": "2026-07-22T10:35:00+09:00",
  "items": [
    {
      "rank": 1,
      "nickname": "시세예언자",
      "settledPredictionCount": 4,
      "totalStakedPoints": 2000,
      "totalPayoutPoints": 8000,
      "payoutRate": 400.0
    }
  ],
  "myRank": {
    "rank": 18,
    "nickname": "택림",
    "settledPredictionCount": 3,
    "totalStakedPoints": 1500,
    "totalPayoutPoints": 3000,
    "payoutRate": 200.0
  },
  "nextCursor": "opaque-cursor",
  "hasNext": true
}
```
### 순위 규칙
- Asia/Seoul 기준 해당 날짜에 정산 완료된 예측만 집계한다.
- 진행 중·취소·유찰 환불 건은 순위 계산에서 제외한다.
- `payoutRate = totalPayoutPoints ÷ totalStakedPoints × 100`
- 스테이크가 0인 사용자는 제외한다.
- 정렬 기준:
	1. `payoutRate` 내림차순
	2. 정산된 예측 건수 내림차순
	3. 완전 동률이면 내부 회원 ID 오름차순으로 순서를 고정한다.
- 총 배당 포인트는 응답 정보로 제공할 수 있지만 동점 판정 조건에는 사용하지 않는다.
- 홈 티커는 `size=10`, 마이페이지는 커서 기반 전체 순위를 사용한다.
- `myRank`는 현재 페이지에 포함되지 않아도 별도로 반환한다.
- 데이터가 없으면 `items=[]`, `myRank=null`을 반환한다.
- Redis에 날짜별 스냅샷을 짧게 캐시하고, 정산 완료 이벤트 발생 시 갱신한다.
- 자정에 데이터를 삭제하기보다 날짜별 집계로 보존하고 화면의 기본 조회 날짜만 오늘로 전환한다.
### 오류
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>조건</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_RANKING_DATE`</td>
<td>날짜 형식 오류 또는 미래 날짜</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_PAGE_SIZE`</td>
<td>조회 크기 범위 초과</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CURSOR`</td>
<td>잘못되거나 만료된 커서</td>
</tr>
<tr>
<td>401</td>
<td>`UNAUTHORIZED`</td>
<td>인증 실패</td>
</tr>
</table>

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [일일 낙찰가 예측 리더보드 조회 원본](https://app.notion.com/0fc776ebfd68824a851a014f870dfe96)

