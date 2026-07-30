# Spring 로그 분석 자동화 사용 가이드

이 저장소에는 Spring Boot 요청 로그를 빠르게 확인하기 위한 다음 도구가 포함되어
있습니다.

- `RequestLoggingFilter`: 요청마다 `requestId`를 발급하고 HTTP 결과를 구조화 로그로 기록
- PowerShell 분석기: 최근 로그에서 반복되는 4xx, 5xx, WARN, ERROR를 그룹화
- `spring-log-triage` Skill: 로그, Java 코드와 Git 변경을 연결해 원인을 자세히 분석
- Codex Stop Hook: Codex 답변이 끝날 때 새 오류 로그가 있는지 확인하고 요약 알림 표시

## 먼저 이해할 점

이 구성은 24시간 동작하는 운영 모니터링 시스템이 아닙니다.

```text
API 요청
→ backend/logs/bidlive.log 기록
→ Codex 답변 종료
→ Stop Hook이 이전 확인 이후의 새 로그 분석
→ 새 오류가 있으면 Codex 화면에 짧은 경고 표시
→ 사용자가 spring-log-triage Skill로 상세 분석 요청
```

Codex를 사용하지 않는 동안 발생한 오류를 즉시 알리지는 않습니다. 운영 환경의
상시 감시와 알림은 추후 Loki, Grafana 같은 중앙 로그 시스템에서 담당해야 합니다.

## 1. 준비 사항

- 저장소의 최신 `dev` 브랜치
- JDK 21
- Git
- Windows PowerShell
- Codex CLI
- 실행 중인 백엔드 서버

저장소 루트 또는 `backend` 디렉터리의 IntelliJ Terminal에서 Codex CLI가 실행되는지
확인합니다.

```powershell
codex.cmd --version
```

백엔드는 JSON 로그 파일을 생성하도록 실행해야 합니다. 현재 로컬 프로파일에는 다음
설정이 포함되어 있습니다.

```yaml
logging:
  file:
    name: logs/bidlive.log
  structured:
    format:
      file: logstash
```

IntelliJ에서 백엔드를 실행할 때 Active profiles를 `local`로 지정하거나 다음 명령을
사용합니다.

```powershell
cd backend
.\gradlew.bat bootRun --args="--spring.profiles.active=local"
```

정상적으로 요청이 처리되면 다음 파일이 생깁니다.

```text
backend/logs/bidlive.log
```

`backend/logs/`는 Git에서 제외되므로 개인의 실행 로그가 저장소에 올라가지 않습니다.

## 2. 분석기 자체 검증

실제 서버 로그를 분석하기 전에 저장소에 포함된 테스트 로그로 분석기가 정상인지
확인합니다. 저장소 루트에서 실행합니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\.agents\skills\spring-log-triage\tests\verify-analyzer.ps1
```

모든 검증 항목이 통과하면 분석기의 오류 분류, WARN 포함 옵션과 잘못된 로그 처리
규칙이 정상이라는 뜻입니다.

## 3. 수동 로그 분석

ERROR와 5xx만 확인하려면 저장소 루트에서 다음 명령을 실행합니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\.agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1
```

404를 포함한 WARN과 모든 4xx도 확인하려면 `-IncludeWarnings`를 추가합니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\.agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1 `
  -IncludeWarnings
```

기본적으로 `backend/logs/bidlive.log`의 최근 1,000줄을 확인합니다. 조사 범위를
늘리거나 다른 로그를 지정할 수도 있습니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\.agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1 `
  -LogPath C:\logs\another-bidlive.log `
  -Tail 5000 `
  -IncludeWarnings
```

주요 결과 필드는 다음과 같습니다.

| 필드 | 의미 |
| --- | --- |
| `hasIssues` | 조사 범위에 분석 대상 오류가 있는지 여부 |
| `issueCount` | 발견한 요청 로그 수 |
| `groups` | HTTP Method, URI, Status별 오류 그룹 |
| `requestIds` | 원본 로그와 요청 흐름을 추적할 ID |
| `invalidJsonLines` | JSON으로 해석하지 못한 로그 줄 수 |
| `invalidRequestLogCount` | HTTP 상태 코드가 잘못 기록된 요청 로그 수 |

## 4. Codex Skill 사용

Codex 앱 또는 CLI에서 다음처럼 요청합니다.

```text
$spring-log-triage 최근 서버 오류를 분석해줘
```

4xx까지 조사하려면 범위를 명시합니다.

```text
$spring-log-triage 최근 WARN과 4xx를 포함해서 서버 오류를 분석해줘
```

특정 요청을 추적할 때는 응답의 `X-Request-ID` 또는 로그의 `requestId`를 함께
전달합니다.

```text
$spring-log-triage requestId=... 요청이 실패한 원인을 분석해줘
```

Skill은 로그에서 확인한 사실과 추정 원인을 구분하고, 관련 Java 코드와 Git 변경,
재현 방법 및 권장 조치를 함께 정리합니다. 분석만 요청한 경우 코드를 자동으로
수정하지 않습니다.

## 5. Codex Stop Hook 활성화

Hook 설정과 스크립트는 저장소에 이미 포함되어 있습니다.

```text
.codex/hooks.json
.codex/hooks/on-stop.ps1
```

각 팀원은 최초 한 번 자신의 Codex에서 프로젝트 Hook을 신뢰하고 활성화해야 합니다.
이 신뢰 상태는 다른 팀원의 PC로 공유되지 않습니다.

1. IntelliJ Terminal에서 저장소 루트 또는 하위 디렉터리로 이동합니다.
2. `codex.cmd`를 실행합니다.
3. `Hooks need review`가 나오면 `Review hooks`를 선택합니다.
4. `Stop` Hook을 열고 `t`를 눌러 신뢰합니다.
5. 체크박스가 `[x] Hook 1`인지 확인합니다.
6. `Esc`를 눌러 Codex 대화 화면으로 돌아갑니다.

처음 실행할 때 검토 화면을 건너뛰었다면 Codex 대화창에서 `/hooks`를 입력합니다.
터미널 높이가 작아 `Stop` 행이 보이지 않으면 방향키로 아래까지 이동하거나 터미널
창을 늘린 뒤 `Stop`을 선택합니다.

정상 활성화 상태는 다음과 같습니다.

```text
Event     Stop
Trust     Trusted
[x] Hook 1
```

`hooks.json` 또는 Hook 명령이 변경되면 다시 `Modified since last trusted`로
표시됩니다. 변경 내용을 확인한 다음 다시 `t`를 눌러 신뢰해야 합니다.

## 6. Hook 동작 확인

백엔드 서버가 실행 중인 상태에서 IntelliJ의 별도 Terminal로 존재하지 않는 경로를
한 번 호출합니다.

```powershell
curl.exe -s -o NUL http://localhost:8080/not-found
```

Codex CLI가 실행 중인 Terminal로 돌아가 간단한 요청을 보냅니다.

```text
현재 브랜치 알려줘
```

Codex 답변이 끝난 뒤 다음과 비슷한 메시지가 나오면 정상입니다.

```text
Stop (completed) says: 새로운 Spring HTTP 오류 1건:
GET /not-found -> 404 (1회)
```

Hook은 알림만 표시합니다. 상세 원인 분석까지 자동으로 시작하지 않으므로 이어서
다음과 같이 요청합니다.

```text
$spring-log-triage 방금 발견한 서버 오류를 자세히 분석해줘
```

같은 로그를 반복해서 알리지 않도록 Hook은 마지막으로 읽은 줄을 다음 파일에
기록합니다.

```text
.codex/runtime/log-cursor.json
```

이 파일은 PC마다 자동 생성되고 Git에서 제외됩니다. 처음부터 다시 분석해야 할 때만
저장소 루트에서 삭제합니다. 삭제 후에는 기존 로그 전체가 다시 분석 대상이 됩니다.

```powershell
Remove-Item -LiteralPath .\.codex\runtime\log-cursor.json `
  -ErrorAction SilentlyContinue
```

## 7. 문제 해결

### Stop Hook이 목록에 보이지 않음

- Codex를 저장소 밖에서 실행하지 않았는지 확인합니다.
- `git rev-parse --show-toplevel` 결과가 이 저장소인지 확인합니다.
- `.codex/hooks.json`이 최신 `dev`에 존재하는지 확인합니다.
- `/hooks` 화면에서 아래로 이동해 `Stop` 항목을 확인합니다.

### `hook exited with code 1`

- 최신 `dev`를 다시 받아 Hook 명령이 `commandWindows`를 사용하는지 확인합니다.
- 저장소 루트에서 스크립트를 직접 실행하지 말고 Codex Stop 시점에 재검증합니다.
- `git`과 `powershell.exe`가 터미널에서 실행되는지 확인합니다.

### Hook은 성공했지만 경고가 없음

- `backend/logs/bidlive.log`가 존재하는지 확인합니다.
- 오류 요청이 로그 파일에 새로 기록되었는지 확인합니다.
- 2xx와 3xx만 발생했다면 경고가 없는 것이 정상입니다.
- `.codex/runtime/log-cursor.json`의 마지막 줄 이후에 새 오류가 있는지 확인합니다.

### 분석기가 로그 파일을 찾지 못함

- 백엔드 실행 위치가 `backend`인지 확인합니다.
- `local` 프로파일의 구조화 파일 로그 설정이 적용되었는지 확인합니다.
- 다른 위치의 로그라면 분석기에 `-LogPath`를 명시합니다.

### 404가 WARN으로 표시됨

현재 로그 계약은 4xx를 WARN으로 분류합니다. 존재하지 않는 URL 호출은 애플리케이션
내부 장애가 아닐 수 있으므로 반복 여부와 실제 호출해야 할 API 경로를 함께
확인합니다.

## 8. 보안 및 커밋 규칙

다음 값은 로그, 분석 결과, 이슈, MR에 포함하지 않습니다.

- 비밀번호
- Authorization 헤더
- Access Token과 Refresh Token
- Cookie와 JSESSIONID
- OAuth Authorization Code와 `state`
- 이메일과 전화번호 원문

커밋 대상은 Skill, 분석기, Hook과 문서입니다. 다음 로컬 실행 파일은 커밋하지
않습니다.

```text
backend/logs/
.codex/runtime/
```

로그 필드와 레벨 정책은
[`backend/docs/observability/logging-contract.md`](../../../backend/docs/observability/logging-contract.md)를
기준으로 합니다.
