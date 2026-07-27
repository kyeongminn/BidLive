---
name: spring-log-triage
description: Spring Boot 구조화 요청 로그를 분석해 반복되는 WARN·ERROR와 4xx·5xx를 분류하고, requestId·관련 Java 코드·Git 변경을 연결해 근거 기반 장애 분석을 수행한다. 이 저장소에서 서버 오류, OAuth/API 실패, 특정 requestId, 반복되는 HTTP 오류 또는 백엔드 로그 분석을 요청할 때 사용한다.
---

# Spring Log Triage

Spring Boot 요청 로그를 빠르게 요약하고, 로그에서 확인된 사실과 추정한 원인을 분리해 보고한다.

## 기본 경로

- 저장소 루트: `git rev-parse --show-toplevel`로 찾는다.
- 기본 로그: `backend/logs/bidlive.log`
- 로그 계약: `backend/docs/observability/logging-contract.md`
- 분석기: `.agents/skills/spring-log-triage/scripts/analyze-recent-errors.ps1`
- 분석기 검증: `.agents/skills/spring-log-triage/tests/verify-analyzer.ps1`

## 분석 절차

1. 저장소 루트와 분석 대상 환경을 확인한다. 환경이 지정되지 않았다면 로컬 로그를 사용한다.
2. 로그 계약을 읽어 필드, 레벨, 기록 금지 항목을 확인한다.
3. 저장소 루트에서 분석기를 실행한다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass `
     -File .\.agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1
   ```

4. 사용자가 4xx, WARN, 잘못된 요청까지 확인해 달라고 한 경우에만 `-IncludeWarnings`를 추가한다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass `
     -File .\.agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1 `
     -IncludeWarnings
   ```

5. 최근 1,000줄에 문제가 없지만 조사할 시간대가 더 넓다면 `-Tail` 값을 늘린다. 다른 파일을 분석할 때는 `-LogPath`에 명시적인 경로를 전달한다.
6. JSON 결과에서 다음 순서로 우선순위를 정한다.
   - `ERROR` 또는 5xx
   - 반복 횟수가 많은 그룹
   - 가장 최근에 발생한 그룹
   - `WARN` 또는 4xx
7. 각 그룹의 `requestIds`, HTTP 메서드, URI, 상태 코드, 횟수, 최초·최근 시각을 증거로 기록한다.
8. 원본 로그에서 해당 `requestId`의 관련 이벤트와 예외 스택을 찾는다. 구조화된 JSON 필드를 우선 사용한다.
9. logger 이름, 예외 클래스, 스택 프레임, 요청 URI를 기준으로 관련 Java 코드와 테스트를 찾는다.
10. `git log`, `git diff`, `git blame`은 최근 변경과 오류의 연관성을 확인할 때만 사용한다. 시간상 연관만으로 변경 사항을 원인으로 단정하지 않는다.
11. 재현 가능한 요청과 가장 작은 검증 방법을 제시한다. 코드 수정은 사용자가 요청한 경우에만 수행한다.

## 결과 해석

- `hasIssues=false`: 조사 범위에서 ERROR/5xx가 발견되지 않았다는 뜻이다. 서버 전체가 정상이라는 뜻으로 확대 해석하지 않는다.
- `invalidJsonLines>0`: 파싱하지 못한 로그가 있으므로 분석 누락 가능성을 알린다.
- `invalidRequestLogCount>0`: 요청 로그는 맞지만 `httpStatus`가 유효하지 않은 항목이 있으므로 로깅 계약 위반으로 표시한다.
- 404와 같은 4xx는 클라이언트 요청 실수, 스캐닝, 존재하지 않는 경로 호출일 수 있다. 반복 패턴과 의도된 API 경로인지 확인한 뒤 서버 결함 여부를 판단한다.
- 5xx인데 예외 스택이 없다면 원인을 확정하지 않는다. 현재 증거가 부족하다고 밝히고 필요한 로그 또는 재현 절차를 제안한다.
- `durationMs`가 큰 요청은 장애가 아니어도 성능 조사 후보로 구분한다.

## 보안 규칙

- 비밀번호, Authorization 헤더, Access Token, Refresh Token, Cookie, JSESSIONID를 출력하거나 보고서에 포함하지 않는다.
- OAuth authorization code와 `state` 원문을 출력하지 않는다.
- 이메일과 전화번호 원문을 출력하지 않는다.
- 민감정보가 로그에 이미 남아 있으면 값 대신 `[REDACTED]`로 표시하고 로깅 계약 위반을 알린다.
- 운영 로그를 외부 서비스나 MCP로 전송하기 전에 조직의 접근 권한과 마스킹 정책을 확인한다.

## 분석기 검증

분석기 또는 테스트 fixture를 수정한 경우 다음 명령을 실행한다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\.agents\skills\spring-log-triage\tests\verify-analyzer.ps1
```

검증이 실패하면 분석 결과를 신뢰하지 말고 실패 항목을 먼저 수정한다.

## 보고 형식

다음 순서로 간결하게 보고한다.

1. **조사 범위**: 로그 경로, 확인한 줄 수, WARN 포함 여부
2. **오류 요약**: 우선순위별 URI·상태·발생 횟수·최근 시각
3. **확인된 사실**: 로그와 코드에서 직접 확인한 내용
4. **원인 후보**: 근거와 확신 수준을 함께 표시
5. **영향 범위**: 사용자 기능과 관련 API
6. **재현·검증 방법**: 요청, 테스트, 확인할 로그
7. **권장 조치**: 가장 작은 수정부터 순서대로 제안

문제가 없더라도 확인한 범위와 남아 있는 한계를 함께 적는다.
