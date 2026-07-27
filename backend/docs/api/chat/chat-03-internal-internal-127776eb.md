# 룰 기반 채팅 필터

> Notion 최종 종합 명세에서 동기화한 로컬 구현 계약이다.  
> 원본: [룰 기반 채팅 필터](https://app.notion.com/127776ebfd688366bcba81389911a396)

## 메타데이터

| 항목 | 값 |
| --- | --- |
| 기능 ID | `CHAT-03` |
| 저장소 도메인 | `chat` |
| Notion 도메인 | 채팅 |
| Method | `INTERNAL` |
| Path / Destination | 내부 처리 |
| 상태 | 미지정 |
| 인증 | 불필요 |
| 공개 범위 | Internal |
| 담당자 | 김경민 |
| 우선순위 | Medium |
| 연결 구분 | 미지정 |
| 의존 대상 | 미지정 |
| 마지막 수정 | 2026-07-27 02:08:10Z |

## 비고

동기 마스킹; 원문은 암호화·접근 감사·보존기간 정책 적용

> **내부 동기 필터 명세** — DB·LLM 호출 없이 금칙어·연락처·계좌 정보를 즉시 마스킹한다.
## 호출 위치
```java
FilterResult filter(String content)
```
## 처리 규칙
- 금칙어는 5분 주기 인메모리 캐시에서 매칭
- 전화번호·메신저 ID·계좌 패턴은 설정된 규칙으로 탐지
- 탐지 구간만 `*`로 치환하고 `maskedFields`에 유형 기록
- 캐시 갱신 실패 시 마지막 정상 캐시 유지
- 필터·감사 로그 실패가 채팅 전송 트랜잭션을 롤백하지 않음
## 결과 예시
```json
{
  "filteredContent": "카톡 ******으로 연락 주세요",
  "maskedFields": ["CONTACT"]
}
```
## 감사 로그 보안
- 원문은 애플리케이션 일반 로그에 출력하지 않음
- `CHAT_MODERATION_LOG.originalContent`는 애플리케이션 계층 암호화 후 저장
- 복호화 권한은 운영 보안 역할로 제한하고 모든 조회를 감사 기록
- 보존 기간은 `moderation.audit-retention-days` 설정값으로 관리하며 기본 30일 후 삭제
- 분석·모니터링에는 원문 대신 messageId, 탐지 유형, 해시만 사용
## 실패 코드
<table>
<tr>
<td>코드</td>
<td>설명</td>
</tr>
<tr>
<td>`CHAT_CONTENT_EMPTY`</td>
<td>공백 입력</td>
</tr>
<tr>
<td>`CHAT_CONTENT_TOO_LONG`</td>
<td>최대 길이 초과</td>
</tr>
</table>
## 필수 테스트
- 금칙어·전화번호·메신저·계좌 및 겹치는 패턴
- 정상 문장 무변경
- 캐시 무중단 교체
- DB·애플리케이션 로그의 평문 원문 미노출
- 권한 없는 감사 원문 조회 차단과 보존기간 삭제

## 출처

- [최종(종합) 명세서](https://app.notion.com/p/679776ebfd68834c9cc801883e05e8c7)
- [룰 기반 채팅 필터 원본](https://app.notion.com/127776ebfd688366bcba81389911a396)

