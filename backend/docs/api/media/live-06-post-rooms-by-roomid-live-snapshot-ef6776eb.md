# 낙찰 순간 방송 스냅샷 캡처 및 저장

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [낙찰 순간 방송 스냅샷 캡처 및 저장](https://app.notion.com/ef6776ebfd6883b99aa301cafcc1edd2)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `LIVE-06` |
| 저장소 도메인 | `media` |
| Notion 도메인 | 방송 |
| Method | `POST` |
| Path / Destination | `/api/v1/rooms/{roomId}/live/snapshot` |
| 상태 | 미지정 |
| 인증 | 필요 |
| 공개 범위 | Internal |
| 담당자 | 이연주 |
| 우선순위 | Medium |
| 연결 구분 | BE↔BE, BE 내부 |
| 의존 대상 | 경매, PostgreSQL |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 요약

낙찰 시점의 방송 프레임을 캡처해 S3에 저장하고 증빙 URL을 반환한다.

## 비고

OpenVidu Image → S3 업로드 (P1)

## 개요
경매 낙찰 순간 미디어 서버의 프레임을 비동기로 캡처해 S3에 저장하고 영수증·증빙용 이미지 URL을 반환한다.
## Request
```javascript
POST /api/v1/rooms/{roomId}/live/snapshot
Authorization: Bearer {accessToken}
Content-Type: application/json
```
```json
{
  "dealId": 9982
}
```
## Response
### 200 OK
```json
{
  "type": "LIVE_SNAPSHOT_CAPTURED",
  "data": {
    "roomId": 102,
    "dealId": 9982,
    "snapshotUrl": "https://s3.ap-northeast-2.amazonaws.com/bidcast-bucket/snapshots/room_102_20260720.jpg",
    "createdAt": "2026-07-20T21:10:00+09:00"
  }
}
```
## 처리 흐름
```plain text
낙찰 및 라이브 세션 확인
→ OpenVidu 프레임 캡처
→ S3 업로드
→ dealId와 snapshotUrl 저장
→ type·data 공통 응답 반환
```
## 확인 필요
- 경매 정산 로직이 호출하는 내부 API인지 판매자 호출 API인지 최종 공개 범위 확정
- 비동기 처리 시 즉시 응답과 완료 이벤트를 분리할지 확정
- 캡처 실패가 낙찰 정산을 중단시키는지 결정

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [낙찰 순간 방송 스냅샷 캡처 및 저장 원본](https://app.notion.com/ef6776ebfd6883b99aa301cafcc1edd2)

