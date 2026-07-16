# SSAFY Group Call

JWT 인증을 기반으로 한 실시간 그룹 화상회의 웹 애플리케이션입니다.

Vue 3 프론트엔드와 Spring Boot 백엔드로 구성되며, 사용자 인증·프로필 관리와 회의 참여 데이터 모델을 구현했습니다.

## 1. 프로젝트 개요

주요 목표는 다음과 같습니다.

- JWT 기반 로그인 및 인증 상태 유지
- 회원가입, 프로필 조회·수정, 회원 탈퇴
- 회의·카테고리·참여자·회의 이력 데이터 모델링
- WebRTC와 Socket.IO 세션 식별자를 회의 참여 정보와 동기화할 수 있는 구조 제공
- 반응형 네비게이션과 로그인 상태별 화면 제공

## 2. 기술 스택

| 구분 | 기술 |
| --- | --- |
| Frontend | Vue 3, Vite, Vue Router, Vuex, Axios, Element Plus |
| Backend | Java 11, Spring Boot 2.7, Spring Security, Spring Data JPA, QueryDSL |
| Database | MySQL 8 |
| Authentication | JWT, BCrypt |
| API Documentation | Swagger / Springfox |
| Realtime 기반 | Kurento WebRTC, WebSocket 관련 의존성 |
| Build | Gradle 6.9.4, npm |

## 3. 주요 구현 기능

### 인증 및 사용자

- 로그인 성공 시 JWT 발급
- 브라우저 로컬 스토리지에 토큰 저장
- Axios 요청에 `Authorization: Bearer {token}` 자동 첨부
- 애플리케이션 진입 시 `/api/v1/users/me`로 로그인 상태 복원
- 만료·위조 토큰의 401 오류 처리 및 자동 로그아웃
- 403 접근 권한 오류 처리
- 회원가입 입력값 검증 및 아이디 중복 확인
- 본인 프로필 조회·수정
- 회원 탈퇴 시 다음 연관 데이터 일괄 삭제
  - 사용자의 회의 참여 정보
  - 사용자의 지난 회의 이력
  - 사용자가 소유한 방과 해당 방의 전체 참여 정보

### 회의 데이터 모델

- 회의와 카테고리 연결
- 사용자와 회의를 `user_conference` 테이블로 N:N 매핑
- 방장과 현재 참여자 수를 함께 조회할 수 있는 QueryDSL 프로젝션
- 회의 생성·참여·퇴장 이력 저장
- WebRTC와 Socket 세션 ID 저장
- 회의 참여 변경과 이력 기록을 하나의 트랜잭션으로 처리

### 프론트엔드

- 로그인 상태에 따른 네비게이션 변경
- 로그인·회원가입 팝업 및 로딩 표시
- 실시간 입력 필드 유효성 검사
- 방 목록 검색·정렬 UI
- 방 목록·상세·지난 회의 이력의 로딩, 빈 화면, 오류 화면
- 데스크톱·모바일 반응형 메뉴

## 4. 데이터베이스 구조

| 테이블 | 설명 |
| --- | --- |
| `user` | 사용자 계정과 프로필 |
| `conference_category` | 업무, 교육, 기타 회의 분류 |
| `conference` | 회의 방, 방장, 카테고리, 채널 정보 |
| `user_conference` | 사용자와 회의의 N:N 참여 관계 및 실시간 세션 정보 |
| `conference_history` | 생성·참여·퇴장 이력 |

관계 구조는 다음과 같습니다.

```text
User 1 ─── N Conference              (방장)
User 1 ─── N UserConference N ─── 1 Conference
User 1 ─── N ConferenceHistory
ConferenceCategory 1 ─── N Conference
```

JPA의 `ddl-auto=update`로 테이블을 생성·갱신하고, `data.sql`로 초기 데이터를 등록합니다.

### 초기 데이터

| 구분 | 값 |
| --- | --- |
| 사용자 ID | `test-1` |
| 비밀번호 | `12345` |
| 이름 | 홍길동 |
| 소속 | SSAFY |
| 직책 | 교육생 |
| 카테고리 | 업무, 교육, 기타 |

초기 비밀번호는 SQL 실행 후 애플리케이션 시작 과정에서 BCrypt 해시로 변환됩니다.

## 5. API

모든 REST API는 `/api/v1` prefix를 사용합니다.

| Method | Endpoint | 설명 | 권한 |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | 로그인 및 JWT 발급 | 전체 |
| POST | `/api/v1/users` | 회원가입 | 전체 |
| GET | `/api/v1/users/me` | 내 프로필 조회 | 로그인 |
| GET | `/api/v1/users/{userId}` | 사용자 ID 중복 확인 | 전체 |
| GET | `/api/v1/users/check-id?id={id}` | 사용자 ID 사용 가능 여부 | 전체 |
| PATCH | `/api/v1/users/{userId}` | 프로필 수정 | 본인 |
| DELETE | `/api/v1/users/{userId}` | 회원 탈퇴 | 본인 |

Swagger UI: [http://localhost:8080/swagger-ui/](http://localhost:8080/swagger-ui/)

### 로그인 요청 예시

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "id": "test-1",
  "password": "12345"
}
```

### 회원가입 요청 예시

```json
{
  "department": "SSAFY",
  "position": "교육생",
  "name": "홍길동",
  "user_id": "test-2",
  "password": "Password1!"
}
```

## 6. 프로젝트 구조

```text
webmobile1-skeleton/
├── backend/
│   ├── src/main/java/com/ssafy/
│   │   ├── api/                 # Controller, Service, Request, Response
│   │   ├── common/              # JWT, 인증, 공통 응답 및 예외 처리
│   │   ├── config/              # Security, JPA, Swagger 설정
│   │   └── db/                  # Entity, Repository, RepositorySupport
│   └── src/main/resources/
│       ├── application.properties
│       └── data.sql             # 초기 사용자·카테고리 데이터
└── frontend/
    └── src/
        ├── common/              # Axios, API, Router
        ├── store/               # Vuex 인증·메뉴 상태
        └── views/               # 인증, 홈, 회의, 이력 화면
```

## 7. 실행 방법

### 사전 요구사항

- JDK 11
- Node.js 20 이상과 npm
- MySQL 8
- 사용 포트: MySQL `3306`, Spring Boot `8080`, Vite `8083`

### 1) 데이터베이스 생성

```sql
CREATE DATABASE IF NOT EXISTS ssafy_web_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
```

`backend/src/main/resources/application.properties`의 접속 정보를 로컬 MySQL 환경에 맞게 변경합니다.

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/ssafy_web_db?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Seoul
spring.datasource.username=YOUR_USERNAME
spring.datasource.password=YOUR_PASSWORD
```

운영 또는 공유 환경에서는 DB 비밀번호와 JWT secret을 환경 변수나 별도 설정 파일로 분리해야 합니다.

### 2) 백엔드 실행

Windows:

```powershell
cd backend
.\gradlew.bat bootRun -x webpack
```

macOS/Linux:

```bash
cd backend
./gradlew bootRun -x webpack
```

### 3) 프론트엔드 실행

```bash
cd frontend
npm install
npm run dev
```

### 4) 접속 주소

| 서비스 | 주소 |
| --- | --- |
| 프론트엔드 | http://localhost:8083 |
| 백엔드 | http://localhost:8080 |
| Swagger UI | http://localhost:8080/swagger-ui/ |

## 8. 테스트 및 빌드

백엔드 단위 테스트:

```powershell
cd backend
.\gradlew.bat test -x processResources
```

프론트엔드 정적 분석과 프로덕션 빌드:

```bash
cd frontend
npx eslint src --ext .vue,.js
npm run build
```

현재 검증 결과:

- 백엔드 컴파일 성공
- 로그인 오류 응답 및 회원 탈퇴 연관 삭제 단위 테스트 4개 통과
- 프론트엔드 프로덕션 빌드 성공
- ESLint 통과
