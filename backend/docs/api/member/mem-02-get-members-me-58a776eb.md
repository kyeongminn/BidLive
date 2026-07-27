# 프로필 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [프로필 조회](https://app.notion.com/58a776ebfd688371a21d81c0af53442c)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `MEM-02` |
| 저장소 도메인 | `member` |
| Notion 도메인 | 회원 |
| Method | `GET` |
| Path / Destination | `/api/v1/members/me` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 신희원 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

마이페이지 상단에 표시할 닉네임, 완료된 판매·구매 건수와 낙찰가 예측 적중률을 조회한다.

## 비고

프로필·지갑·마이페이지 목록 API 분리 완료

## 개요
로그인 사용자의 마이페이지 상단에 표시할 프로필 요약 정보를 조회한다.
새 와이어프레임 기준으로 닉네임과 완료된 판매·구매 건수, 낙찰가 예측 적중률을 반환한다. 포인트 지갑과 거래 목록은 각각 전용 API에서 별도로 조회한다.
## Request
```javascript
GET /api/v1/members/me
Authorization: Bearer {accessToken}
```
### Request Body
요청 본문 없음.
## Response
### 200 OK
```json
{
  "memberId": 25,
  "nickname": "준호",
  "activitySummary": {
    "salesCount": 3,
    "purchaseCount": 7,
    "predictionParticipationCount": 13,
    "predictionHitCount": 8,
    "predictionHitRate": 61.54
  }
}
```
### Response Field
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>설명</td>
</tr>
<tr>
<td>`memberId`</td>
<td>Long</td>
<td>우리 서비스 내부 회원 ID</td>
</tr>
<tr>
<td>`nickname`</td>
<td>String</td>
<td>입찰과 채팅에 표시되는 서비스 닉네임</td>
</tr>
<tr>
<td>`activitySummary`</td>
<td>Object</td>
<td>마이페이지 상단 활동 요약</td>
</tr>
<tr>
<td>`activitySummary.salesCount`</td>
<td>Long</td>
<td>판매자로서 거래 완료된 건수</td>
</tr>
<tr>
<td>`activitySummary.purchaseCount`</td>
<td>Long</td>
<td>구매자로서 거래 완료된 건수</td>
</tr>
<tr>
<td>`activitySummary.predictionParticipationCount`</td>
<td>Long</td>
<td>정산이 완료된 낙찰가 예측 참여 건수</td>
</tr>
<tr>
<td>`activitySummary.predictionHitCount`</td>
<td>Long</td>
<td>실제 낙찰가 대비 오차율 5% 이내로 적중한 건수</td>
</tr>
<tr>
<td>`activitySummary.predictionHitRate`</td>
<td>Double</td>
<td>예측 적중률(%). 소수점 둘째 자리까지 반환</td>
</tr>
</table>
## 집계 규칙
- `salesCount`는 사용자가 판매자인 거래 중 `COMPLETED` 상태의 건수다.
- `purchaseCount`는 사용자가 구매자인 거래 중 `COMPLETED` 상태의 건수다.
- 예측 적중은 정산 완료된 예측 중 실제 낙찰가와의 오차율이 5% 이하인 경우다.
- 유찰·강제 종료 등으로 베팅 포인트가 전액 환불된 예측은 참여 건수와 적중률 계산에서 제외한다.
- `predictionHitRate = predictionHitCount / predictionParticipationCount × 100`으로 계산한다.
- 정산 완료된 예측 참여가 0건이면 `predictionHitRate=0.0`을 반환한다.
- 닉네임은 낙찰 결과에서 다른 사용자에게 노출할 때 서버가 마스킹하며, 본인 프로필 조회에서는 원문을 반환한다.
## API 범위 분리
<table>
<tr>
<td>마이페이지 영역</td>
<td>사용 API</td>
</tr>
<tr>
<td>닉네임·판매·구매·예측 적중률</td>
<td>`GET /api/v1/members/me`</td>
</tr>
<tr>
<td>거래 포인트·베팅 포인트 지갑</td>
<td>`GET /api/v1/members/me/wallets`</td>
</tr>
<tr>
<td>지금 할 일·낙찰 받은·개최한 거래 목록</td>
<td>`GET /api/v1/members/me/deals` 계열</td>
</tr>
<tr>
<td>참여했지만 낙찰되지 않은 경매·예측 이력</td>
<td>참여 이력 조회 API에서 별도 제공</td>
</tr>
</table>
> 지갑과 거래 목록을 프로필 응답에 함께 넣지 않는다. 각 영역의 갱신 주기와 데이터 크기가 다르므로 프론트가 병렬로 호출한다.
## 검증 규칙
- Access Token의 `memberId`를 기준으로 본인 정보만 조회한다.
- 회원이 온보딩을 완료한 뒤 마이페이지에 진입하므로 `nickname`은 필수 값이다.
- 모든 집계는 현재 회원이 당사자인 데이터만 대상으로 한다.
- 통계 조회 실패 시 임의의 기본값으로 성공 응답하지 않고 서버 오류로 처리한다.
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
<td>Access Token이 없거나 유효하지 않음</td>
</tr>
<tr>
<td>404</td>
<td>`MEMBER_NOT_FOUND`</td>
<td>인증 정보에 해당하는 회원이 존재하지 않음</td>
</tr>
<tr>
<td>409</td>
<td>`ONBOARDING_NOT_COMPLETED`</td>
<td>최초 프로필 설정 또는 필수 약관 동의가 완료되지 않음</td>
</tr>
<tr>
<td>500</td>
<td>`PROFILE_SUMMARY_QUERY_FAILED`</td>
<td>프로필 활동 요약 집계 실패</td>
</tr>
</table>
## 처리 흐름
```plain text
Access Token 검증
→ memberId 추출
→ Member와 온보딩 완료 여부 조회
→ 완료된 판매 거래 건수 집계
→ 완료된 구매 거래 건수 집계
→ 정산 완료 예측 참여·적중 건수 집계
→ 예측 적중률 계산
→ 마이페이지 프로필 요약 반환
```
## 화면 매핑
```plain text
준호
판매 3 · 구매 7 · 예측 적중률 62%
```
- 프로필 원형 아바타에 표시되는 글자는 프론트가 `nickname`에서 생성한다.
- 거래 포인트·베팅 포인트 카드는 지갑 조회 API 응답으로 표시한다.
- `지금 할 일`과 거래 탭 목록은 거래 조회 API 응답으로 표시한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [프로필 조회 원본](https://app.notion.com/58a776ebfd688371a21d81c0af53442c)

