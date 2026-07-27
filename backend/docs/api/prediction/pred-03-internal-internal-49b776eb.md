# 예측 고정 배당 정산

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [예측 고정 배당 정산](https://app.notion.com/49b776ebfd688312a6e481909c299229)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `PRED-03` |
| 저장소 도메인 | `prediction` |
| Notion 도메인 | 예측 |
| Method | `INTERNAL` |
| Path / Destination | 내부 처리 |
| 상태 | 확정 |
| 인증 | 불필요 |
| 공개 범위 | Internal |
| 담당자 | 김택림 |
| 우선순위 | Medium |
| 연결 구분 | BE↔BE, BE 내부 |
| 의존 대상 | PostgreSQL, 포인트, 경매 |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 요약

경매 결과 확정 후 예측 오차율에 따른 고정 배당을 비동기로 계산하고 베팅 포인트 원장에 반영한다.

## 비고

1% 이내 ×5, 3% 이내 ×3, 5% 이내 ×1, 그 외 0

## 정산 규칙
```plain text
errorRate = abs(predictedPrice - finalPrice) / finalPrice × 100
1% 이내  → stakeAmount × 5
3% 이내  → stakeAmount × 3
5% 이내  → stakeAmount × 1
그 외    → 0
```
## 처리 흐름
```plain text
auction_result 확정
→ 정산 대상 prediction 조회
→ 오차율·밴드·배수 계산
→ payoutAmount 계산
→ BETTING 지갑 반영
→ point_ledger 배당 기록
→ prediction HIT/MISS 갱신
```
- 입찰·낙찰 정산 트랜잭션과 분리한다.
- 동일 예측은 한 번만 정산한다.
- `NO_BID`, `HOST_LEFT`, `FORCED`이면 전액 환불하고 `REFUNDED` 처리한다.

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [예측 고정 배당 정산 원본](https://app.notion.com/49b776ebfd688312a6e481909c299229)

