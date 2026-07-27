# 포인트 원장 내역 조회

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [포인트 원장 내역 조회](https://app.notion.com/499776ebfd68838aa92081deb56666a8)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `PNT-02` |
| 저장소 도메인 | `wallet` |
| Notion 도메인 | 포인트 |
| Method | `GET` |
| Path / Destination | `/api/v1/members/me/point-ledgers` |
| 상태 | 확정 |
| 인증 | 필요 |
| 공개 범위 | User |
| 담당자 | 신희원 |
| 우선순위 | High |
| 연결 구분 | Front↔BE |
| 의존 대상 | Front, PostgreSQL, 포인트 |
| 마지막 수정 | 2026-07-27 02:08:12Z |

## 요약

거래·베팅 재화 타입과 충전·홀드·해제·차감·복구·지급·베팅·배당 유형을 포함한 포인트 원장을 조회한다.

## 비고

P0, 모든 증감 이력 감사 가능

## 개요
로그인 사용자의 거래·베팅 포인트 원장 이력을 최신순으로 조회한다. 커서 기반 페이징을 사용하며 원장 행은 수정하지 않고 정정 거래를 새 행으로 기록한다.
## Request
```javascript
GET /api/v1/members/me/point-ledgers?walletType=TRADE&transactionType=HOLD&cursor={cursor}&size=20
Authorization: Bearer {accessToken}
```
### Query Parameter
<table>
<tr>
<td>필드</td>
<td>타입</td>
<td>필수</td>
<td>설명</td>
</tr>
<tr>
<td>`walletType`</td>
<td>Enum</td>
<td>선택</td>
<td>`TRADE` 또는 `BETTING`. 생략하면 전체 지갑 조회</td>
</tr>
<tr>
<td>`transactionType`</td>
<td>Enum</td>
<td>선택</td>
<td>`CHARGE`, `HOLD`, `RELEASE`, `SETTLEMENT`, `REFUND`, `GRANT`, `BET`, `PAYOUT` 등 거래 유형</td>
</tr>
<tr>
<td>`cursor`</td>
<td>String</td>
<td>선택</td>
<td>이전 응답의 `nextCursor`. 최초 조회 시 생략</td>
</tr>
<tr>
<td>`size`</td>
<td>Integer</td>
<td>선택</td>
<td>조회 개수. 기본 20, 최대 100</td>
</tr>
</table>
## Response
### 200 OK
```json
{
  "items": [
    {
      "ledgerId": 1001,
      "walletType": "TRADE",
      "transactionType": "HOLD",
      "amount": 82000,
      "balanceAfter": 200000,
      "heldAmountAfter": 82000,
      "referenceType": "BID",
      "referenceId": 351,
      "createdAt": "2026-07-20T21:12:44+09:00"
    }
  ],
  "nextCursor": null,
  "hasNext": false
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
<td>`items`</td>
<td>Array</td>
<td>조회된 포인트 원장 목록</td>
</tr>
<tr>
<td>`nextCursor`</td>
<td>String / null</td>
<td>다음 조회 시 `cursor`로 전달할 불투명한 값. 다음 페이지가 없으면 `null`</td>
</tr>
<tr>
<td>`hasNext`</td>
<td>Boolean</td>
<td>다음 원장 내역 존재 여부</td>
</tr>
</table>
## 조회·정렬 규칙
- `createdAt DESC, ledgerId DESC` 순서로 조회한다.
- 커서 내부에는 현재 응답의 마지막 항목을 식별하는 `createdAt`과 `ledgerId`를 포함할 수 있다.
- 프론트는 커서 내부를 해석하지 않고 다음 요청에 그대로 전달한다.
- `hasNext=true`이면 `nextCursor`는 반드시 값이 있고, `hasNext=false`이면 `nextCursor=null`이다.
## 오류 응답
<table>
<tr>
<td>HTTP</td>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_CURSOR`</td>
<td>커서 형식이 잘못됨</td>
</tr>
<tr>
<td>400</td>
<td>`INVALID_LEDGER_FILTER`</td>
<td>지원하지 않는 지갑 또는 거래 유형</td>
</tr>
<tr>
<td>401</td>
<td>`UNAUTHORIZED`</td>
<td>인증 실패</td>
</tr>
<tr>
<td>404</td>
<td>`WALLET_NOT_FOUND`</td>
<td>회원의 포인트 지갑이 존재하지 않음</td>
</tr>
</table>
## 처리 흐름
```plain text
인증 사용자 확인
→ Query Parameter 검증
→ cursor 디코딩
→ 조건에 맞는 원장 size+1건 조회
→ 다음 페이지 존재 여부 판정
→ 마지막 항목으로 nextCursor 생성
→ 원장 목록 반환
```
## 원장 원칙
- 원장 행은 생성 후 수정·삭제하지 않는다.
- 오류 정정이 필요하면 반대 방향의 정정 원장 행을 추가한다.
- `referenceType`과 `referenceId`로 입찰·거래·예측 등 발생 원인을 추적한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [포인트 원장 내역 조회 원본](https://app.notion.com/499776ebfd68838aa92081deb56666a8)

