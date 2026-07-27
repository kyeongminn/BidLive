# AI 기반 상품 이미지·텍스트 검열

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [AI 기반 상품 이미지·텍스트 검열](https://app.notion.com/d62776ebfd6883b8846981bc0547fad7)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `AI-04` |
| 저장소 도메인 | `product` |
| Notion 도메인 | AI |
| Method | `POST` |
| Path / Destination | `/api/v1/ai/products/inspect` |
| 상태 | 미지정 |
| 인증 | 필요 |
| 공개 범위 | Seller |
| 담당자 | 이연주 |
| 우선순위 | Medium |
| 연결 구분 | Front↔BE, BE↔AI |
| 의존 대상 | Front, AI, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:11Z |

## 요약

상품 등록 이미지와 설명을 AI로 검열해 승인 여부와 위험 정보를 반환한다.

## 비고

Vision LLM/Moderation API (P1)

## 개요
판매자가 등록한 상품 이미지와 설명을 AI로 분석해 유해성·불법성 여부 및 등록 승인 결과를 반환한다.
## Request
```javascript
POST /api/v1/ai/products/inspect
Authorization: Bearer {accessToken}
Content-Type: application/json
```
```json
{
  "productId": 45
}
```
## Response
### 200 OK
```json
{
  "type": "AI_INSPECTION_RESULT",
  "data": {
    "productId": 45,
    "isApproved": true,
    "riskScore": 0.02,
    "flaggedCategories": [],
    "reason": "정상적인 거래 물품입니다.",
    "createdAt": "2026-07-20T21:00:00+09:00"
  }
}
```
## 검증 규칙
- 인증 사용자가 해당 상품을 등록한 판매자여야 한다.
- 검열할 상품과 이미지가 존재해야 한다.
- `riskScore` 범위와 승인 임계값을 서버 정책으로 고정해야 한다.
- 재검열 시 이전 결과의 보존 여부와 최신 결과 적용 기준을 정의해야 한다.
## 처리 흐름
```plain text
상품 소유권 및 입력 데이터 확인
→ 이미지·텍스트 검열 요청
→ 결과 정규화 및 저장
→ type·data 공통 응답 반환
```
## 확인 필요
- 동기 응답인지 비동기 작업·완료 이벤트인지 확정
- 검열 제공자 장애 시 재시도 및 수동 검토 전환 정책 확정

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [AI 기반 상품 이미지·텍스트 검열 원본](https://app.notion.com/d62776ebfd6883b8846981bc0547fad7)

