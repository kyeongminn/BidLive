# BidLive (비드라이브)

판매자의 라이브 방송을 보면서 **비공개로 입찰**하고, 최고 입찰자가 **2등 입찰가 기준으로 낙찰**받는 라이브 비크리(Vickrey) 경매 플랫폼입니다.

> SSAFY 15기 2학기 공통 프로젝트 · 2026.07.06 ~ 2026.08.14 · 6명
> 팀 저장소는 SSAFY GitLab에 있으며, 이 저장소는 `dev` 브랜치를 공개용으로 옮긴 사본입니다.

| 상향 입찰 | 낙찰가 예측 |
| --- | --- |
| ![라이브 방송 중 비공개 상향 입찰과 실시간 채팅](docs/images/live-bid.png) | ![같은 방송에서 낙찰가 예측 베팅 탭](docs/images/live-prediction.png) |

진행 중에는 입찰 건수와 참여자 수만 보이고, 다른 사람의 금액과 순위는 보이지 않습니다.

## 서비스 소개

공개 호가 경매에서는 다른 사람의 가격을 보고 따라 올리게 됩니다. BidLive는 라이브 방송으로 상품 상태를 충분히 보여 주면서, 입찰은 각자가 생각하는 최대 금액으로만 하도록 설계했습니다.

**비크리 정산 규칙**

- 유효 입찰이 없으면 유찰
- 유효 입찰이 1건이면 하한가로 낙찰
- 유효 입찰이 2건 이상이면 최고 입찰자가 `max(하한가, 2등 입찰가)`를 지불
- 최고 금액이 같으면 먼저 접수된 입찰 우선
- 낙찰자는 본인 입찰가와 결제액의 차액, 미낙찰자는 홀드 금액 전액을 돌려받음

**라이브와 비공개의 균형**: 진행 중에는 금액 대신 참여 움직임만 보여 줍니다.

| 진행 중 공개 | 진행 중 비공개 | 종료 후 공개 |
| --- | --- | --- |
| 입찰 건수, 참여자 수, 시청자 수, 본인 입찰가 | 타인의 금액·닉네임·순위, 최고가, 2등가 | 최고가·2등가·최종가, 마스킹된 입찰 이력, 본인 결과 |

입찰하지 않는 시청자도 **낙찰가 예측**으로 참여할 수 있습니다. 한 경매에서 입찰과 예측은 첫 행동에서 하나로 정해집니다.

## 사용자 흐름

```text
카카오 로그인 · 온보딩
  → 경매방 개설 또는 입장
  → 판매자 라이브 송출 (OpenVidu)
  → 비공개 입찰  또는  낙찰가 예측
  → 실시간 채팅 · 질문 · 고정 공지 · 시청자 수
  → 서버 시각 기준 경매 종료
  → 비크리 정산 + 예측 정산
  → 결과 확인 · 배송 · 수령 · 거래 완료
```

## 주요 기능

| 영역 | 기능 |
| --- | --- |
| 회원 | Kakao OAuth, JWT Access/Refresh Token, 온보딩, 약관, 프로필 |
| 경매방 | 생성·조회·수정·삭제, 예약·즉시 시작, 연장, 자동 종료 |
| 라이브 | OpenVidu Publisher·Subscriber 토큰, 시청자 수 |
| 입찰·정산 | 비공개 상향 입찰, 포인트 홀드, 멱등 처리, 비크리 낙찰 판정 |
| 예측 | 낙찰가 예측, 오차 구간별 배당, 리더보드 |
| 채팅 | STOMP 송수신, 이력, 고정 공지, 질문 큐, 마스킹·검열 |
| 거래 | 배송지, 발송·수령 확인, 거래 완료 |
| AI | 상품 이미지 검사, 판매자 발화 요약(중간 입장자용), 채팅 문맥 검열 |
| 운영 | 신고·강제 종료, 구조화 로그, Actuator·Micrometer 지표 |

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, WebSocket/STOMP, Flyway |
| Data | PostgreSQL, Redis, MinIO(S3 호환) |
| Frontend | Vue 3, TypeScript, Vite, Pinia, Vue Router, Tailwind CSS v4 |
| 실시간·미디어 | STOMP over WebSocket, OpenVidu |
| 외부 연동 | Kakao OAuth, SSAFY GMS(LLM·STT) |
| 테스트·운영 | JUnit, Testcontainers, Vitest, k6, Actuator·Micrometer |

## 시스템 구조

```text
Vue 3 Frontend
  ├─ REST (Axios)
  ├─ STOMP over WebSocket
  └─ OpenVidu Browser
          ↓
Spring Boot Backend
  ├─ api             REST·STOMP 진입점, DTO
  ├─ application     유스케이스, 트랜잭션
  ├─ domain          상태·정책·이벤트
  └─ infrastructure  JPA · Redis · OpenVidu · GMS · S3
        ↓
PostgreSQL · Redis · OpenVidu · MinIO · SSAFY GMS
```

백엔드는 `auction`, `auth`, `bid`, `chat`, `common`, `deal`, `media`, `member`, `prediction`, `product`, `report`, `wallet` 도메인으로 나뉩니다. 도메인끼리는 서로의 JPA Entity나 Infrastructure를 직접 참조하지 않고 공개된 Application 계약으로만 호출합니다([package-boundaries](backend/docs/architecture/package-boundaries.md)).

## 내 담당 — 김경민 (Backend)

실시간 채팅과 공통 WebSocket 기반을 맡았습니다. 비크리의 비공개 원칙이 실시간 환경에서도 지켜지도록 하는 부분입니다.

![담당 구간 구조도: STOMP 인증·구독 권한, 실시간 채팅, 재접속 복원·관측 지표, 검열 워커](docs/images/my-part-architecture.png)

- **STOMP 연결 인증**: `CONNECT` 헤더의 JWT를 검증해 세션 Principal을 만들고, 만료·위조·정지 회원을 구분해 거절
- **목적지별 구독 인가**: 방 공개 범위, 판매자 전용 채널, 개인 채널 소유 여부를 서버에서 확인하고, 실패는 요청자 개인 오류 채널로 반환
- **연결을 끊지 않는 토큰 재인증**: `/app/auth/renew`로 Principal과 세션 만료 시각을 원자적으로 갱신하고 기존 구독은 유지
- **채팅 정합성**: `clientMessageId` 멱등 저장, PostgreSQL 커밋 후에만 이벤트 발행, Redis Lua로 슬로우 모드 원자 처리
- **동기 마스킹 + 비동기 LLM 검열**: 연락처·계좌번호는 즉시 마스킹하고, 문맥 검열은 GMS LLM으로 비동기 처리(재시도·DLQ, AES-GCM 암호화 감사 로그)
- **고정 공지·질문 큐**: 공지 등록·교체·해제, 질문 큐 커서 조회와 멱등 해결 처리
- **재접속 상태 복원**: 경매 상태·`stateVersion`·입찰/참여자 수·시청자 수·본인 참여·공지·뮤트를 REST 스냅샷 하나로 복원
- **시청 세션 집계**: Redis ZSET + TTL로 구독 기준 시청자 수 집계, Redis 장애 시 방어 처리
- **실시간 관측성**: REST·STOMP 공통 `correlationId`, 구조화 로그, Micrometer 지표(JWT·채팅 원문·회원 ID는 태그에서 제외)

**채팅 메시지 처리 순서**: 같은 `clientMessageId`는 한 번만 저장하고, 트랜잭션이 커밋된 뒤에만 이벤트를 보냅니다.

![채팅 메시지 처리 순서: 멱등 키 확인 → 저장 → 커밋 → 이벤트 발행](docs/images/chat-message-flow.png)

**비동기 검열**: 채팅은 먼저 화면에 보이고, LLM이 정책 위반으로 판단하면 작성자에게 경고를 보냅니다.

<img src="docs/images/chat-moderation.png" alt="LLM 검열 결과로 작성자에게 표시된 경고" width="360">

## 실행 방법

**Backend** (JDK 21, Docker 필요)

```bash
cd backend
cp .env.example .env        # 값 채우기
set -a; source .env; set +a
docker compose up -d postgres redis minio
docker compose run --rm minio-init
./gradlew bootRun
```

환경변수 목록은 [backend/README.md](backend/README.md)를 참고하세요.

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

## 폴더 구조

```text
backend/    Spring Boot 서버, API·아키텍처 문서(backend/docs)
frontend/   Vue 3 클라이언트
tests/k6/   입찰 burst · WebSocket 접속 부하 테스트
docs/adr/   설계 결정 기록
sub1/       프로젝트 시작 전 개인별 실습 제출물
```

## 팀

김경민 · 김택림 · 박로야 · 신희원 · 이연주 · 최진우
