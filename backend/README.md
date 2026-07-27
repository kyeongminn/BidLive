# BidLive Backend

BidLive 서비스의 Spring Boot 백엔드 프로젝트입니다. 도메인별 패키지와 계층별
`package-info.java`를 통해 코드의 배치 기준과 의존성 원칙을 관리합니다.

## 기술 스택

- Java 21
- Spring Boot 3.5.16
- Gradle
- Spring Web, Validation
- Spring Security, OAuth2 Client
- Spring Data JPA, PostgreSQL
- Spring Data Redis
- WebSocket/STOMP
- Lombok

## 실행 전 준비

다음 프로그램이 필요합니다.

- JDK 21
- PostgreSQL
- Redis를 사용하는 기능을 개발하거나 실행하는 경우 Redis

기본 데이터베이스 연결 정보는 다음과 같습니다.

- URL: `jdbc:postgresql://localhost:5432/bidlive`
- 사용자명: `root`
- 비밀번호: 환경변수 `DB_PASSWORD`로 반드시 지정

## 환경변수

| 변수 | 필수 여부 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `DB_URL` | 선택 | `jdbc:postgresql://localhost:5432/bidlive` | PostgreSQL JDBC URL |
| `DB_USERNAME` | 선택 | `root` | PostgreSQL 사용자명 |
| `DB_PASSWORD` | 필수 | 없음 | PostgreSQL 비밀번호 |
| `KAKAO_CLIENT_ID` | 필수 | 없음 | 카카오 앱의 REST API 키 |
| `KAKAO_CLIENT_SECRET` | 필수 | 없음 | 카카오 앱의 Client Secret |
| `FRONTEND_OAUTH_CALLBACK_URI` | 선택 | `http://localhost:5173/oauth/callback` | OAuth 처리 후 이동할 프론트 주소 |
| `OAUTH_LOGIN_CODE_TTL` | 선택 | `2m` | 일회용 로그인 코드 Redis 만료 시간 |
| `JWT_ISSUER` | 선택 | `bidlive` | JWT 발급자 |
| `JWT_SECRET_BASE64` | 필수 | 없음 | 32바이트 이상의 JWT HMAC 키를 Base64로 인코딩한 값 |
| `JWT_ACCESS_TOKEN_TTL` | 선택 | `30m` | Access Token 만료 시간 |
| `JWT_REFRESH_TOKEN_TTL` | 선택 | `14d` | Refresh Token 만료 시간 |

저장소의 `.env.example`을 복사하여 로컬 설정 파일을 만듭니다.

```bash
cp .env.example .env
```

`.env`의 값을 로컬 환경에 맞게 수정한 후 환경변수로 로드합니다.

```bash
set -a
source .env
set +a
```

Spring Boot는 별도 라이브러리 없이 `.env` 파일을 자동으로 읽지 않습니다.
따라서 위와 같이 셸에 로드하거나 IntelliJ IDEA의 Run/Debug Configuration에서
Environment variables에 직접 등록해야 합니다.

`.env`는 Git에서 제외되며 실제 비밀번호, JWT Secret, OAuth Client Secret 등의
비밀정보를 저장소에 커밋하면 안 됩니다. `.env.example`에는 변수명과 안전한 예시만
작성합니다.

## 카카오 OAuth 설정

카카오 디벨로퍼스에서 카카오 로그인을 활성화하고 다음 Redirect URI를 등록합니다.

```text
http://localhost:8080/login/oauth2/code/kakao
```

카카오 앱의 REST API 키를 `KAKAO_CLIENT_ID`, Client Secret을
`KAKAO_CLIENT_SECRET` 환경변수로 주입합니다. 로그인 시작 경로는 다음과 같으며,
Spring Security OAuth2 Client가 `state`를 생성하고 카카오 인증 화면으로
리다이렉트합니다.

```text
GET http://localhost:8080/oauth2/authorization/kakao
```

이 경로는 이메일이나 비밀번호를 받는 API가 아닙니다. 프론트는 로그인 버튼 클릭 시
폼 데이터를 전송하지 않고 브라우저를 이 경로로 이동시킵니다.

카카오 인증이 끝나면 Spring Security가 Callback에서 `state`와 Authorization Code를
검증하고 카카오 사용자 정보를 조회합니다. 처음 확인된 카카오 계정이면 회원,
소셜 계정, TRADE/BETTING 지갑을 하나의 DB 트랜잭션으로 생성합니다. 이후 Redis에
짧게 저장한 일회용 로그인 코드만 프론트 URL에 포함합니다.

```text
http://localhost:5173/oauth/callback?code={oneTimeLoginCode}
```

카카오 Access Token은 DB에 저장하거나 프론트에 전달하지 않습니다. 프론트는
일회용 코드를 `POST /api/v1/auth/oauth2/token`으로 교환합니다.

```http
POST /api/v1/auth/oauth2/token
Content-Type: application/json

{
  "loginCode": "one-time-code"
}
```

교환에 성공하면 Access Token과 회원 요약 정보를 응답 본문으로 반환하고,
Refresh Token은 `HttpOnly`, `Secure`, `SameSite=Lax` 쿠키로 발급합니다.
FE의 로그인 직후 권한 및 이용 상태 판단을 위해 `member.status`와
`member.role`을 함께 반환합니다.

```json
{
  "tokenType": "Bearer",
  "accessToken": "eyJ...",
  "expiresIn": 1800,
  "member": {
    "memberId": 25,
    "nickname": null,
    "onboardingRequired": true,
    "status": "ACTIVE",
    "role": "USER"
  }
}
```

`SUSPENDED` 회원은 로그인할 수 있으며 상태가 응답에 포함됩니다. 실제 입찰,
베팅, 채팅 제한은 각 보호 API에서도 서버 인가 규칙으로 적용해야 합니다.
`WITHDRAWN` 회원은 토큰을 발급하지 않습니다.

개발용 JWT 키는 다음 PowerShell 명령으로 만들 수 있습니다.

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

## 실행

```bash
./gradlew bootRun
```

Windows에서는 다음 명령을 사용합니다.

```powershell
.\gradlew.bat bootRun
```

로컬에서 PostgreSQL 없이 먼저 서버를 띄울 때는 `local` 프로파일을 사용합니다.
이 프로파일은 H2 메모리 DB를 사용하므로 별도 DB 설치 없이 실행할 수 있습니다.

```powershell
.\gradlew.bat bootRun --args='--spring.profiles.active=local'
```

IntelliJ IDEA에서는 다음처럼 설정합니다.

- Gradle JVM: `Eclipse Temurin 21`
- Use Gradle from: `gradle-wrapper.properties`
- Run Configuration의 Active profiles: `local`

## 테스트

```bash
./gradlew test
```

## 빌드

```bash
./gradlew clean build
```

빌드 결과는 `build/`에 생성되며 Git에서 제외됩니다.

## 패키지 구조

기능별 최상위 패키지는 `src/main/java/com/ssafy/bidlive/` 아래에 위치합니다.

```text
com.ssafy.bidlive
├── auction
├── auth
├── bid
├── chat
├── deal
├── media
├── member
├── prediction
├── product
├── report
├── wallet
└── common
```

각 기능 패키지는 다음 계층을 기준으로 구성합니다.

| 패키지 | 역할 |
| --- | --- |
| `api` | REST 및 WebSocket 요청을 받는 진입점 |
| `api.dto` | 요청·응답 및 메시지 전달 객체 |
| `application` | 유스케이스 실행과 트랜잭션 흐름 조율 |
| `domain` | 핵심 상태, 행위 및 비즈니스 규칙 |
| `infrastructure` | DB, Redis, OpenVidu 등 외부 기술 구현 |

`common`에는 특정 도메인 하나에 속하지 않고 여러 도메인이 함께 사용하는 설정,
예외, 응답, 보안, 이벤트 및 보조 코드만 배치합니다.

각 패키지의 상세 배치 기준은 해당 디렉터리의 `package-info.java`에서 확인할 수
있습니다. IntelliJ IDEA에서는 Javadoc 왼쪽의 Toggle Rendered View를 누르거나
`Ctrl+Alt+Q`를 사용하면 HTML 태그 없이 렌더링된 문서로 볼 수 있습니다.

## 설정 파일 관리 원칙

- `application.yml`은 공통 설정과 환경변수 참조만 포함하여 Git에 커밋합니다.
- 실제 비밀값은 환경변수 또는 배포 환경의 Secret 관리 기능으로 주입합니다.
- 개인용 Spring 설정은 Git에서 제외된 `application-local.yml` 등에 둘 수 있습니다.
- 비밀값이 저장소에 커밋되었다면 파일에서 삭제하는 것만으로 끝내지 말고 해당 값을 즉시 교체합니다.
