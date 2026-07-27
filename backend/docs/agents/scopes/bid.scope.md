# Bid Scope

이 scope는 `bid` 도메인 전체를 하나의 담당 범위가 소유할 때 사용하는 기본 scope다.
같은 도메인을 여러 팀원이 나누어 담당하면 이 파일을 기능별 scope로 분리한다.

## Scope Information

| 항목 | 값 |
| --- | --- |
| Scope ID | `bid` |
| Notion 명세 담당자 | 김택림 |
| 실제 작업 담당자 | 작업 지시에서 지정 |
| 담당 기능 | 입찰 접수·원자 처리와 입찰 실시간 계약 |
| API 색인 | [docs/api/bid/README.md](../../api/bid/README.md) |

## Owned Paths

- `src/main/java/com/ssafy/bidlive/bid/**`
- `src/test/java/com/ssafy/bidlive/bid/**`
- `docs/api/bid/**`

## Owned APIs

| 기능 ID | Method | Path / Destination | 상태 | 명세 |
| --- | --- | --- | --- | --- |
| `BID-01` | `INTERNAL` | 내부 처리 | 작성 중 | [원자적 입찰 처리](../../api/bid/bid-01-internal-internal-0d0776eb.md) |
| `BID-02` | `WS` | `/topic/auctions/{auctionId}` | 작성 중 | [입찰 상태 브로드캐스트](../../api/bid/bid-02-ws-topic-auctions-by-auctionid-0f1776eb.md) |
| `BID-04` | `WS` | `/topic/auctions/{auctionId}` | 작성 중 | [입찰 기세(Vibe) 피드](../../api/bid/bid-04-ws-topic-auctions-by-auctionid-8a9776eb.md) |
| `BID-06` | `POST` | `/api/v1/auctions/{auctionId}/bids` | 작성 중 | [금액 직접 입력 입찰](../../api/bid/bid-06-post-auctions-by-auctionid-bids-c39776eb.md) |
| `BID-08` | `GET` | `/api/v1/auctions/{auctionId}/bid-flow` | 확정 | [입찰 흐름 그래프 조회](../../api/bid/bid-08-get-auctions-by-auctionid-bid-flow-f6e776eb.md) |
| `BID-10` | `WS` | `/topic/auctions/{auctionId}` | 확정 | [집계 중 상태 브로드캐스트](../../api/bid/bid-10-ws-topic-auctions-by-auctionid-09f776eb.md) |

## Owned WebSocket Events

| 연관 기능 ID | Event Type | Destination | 상태 | 명세 |
| --- | --- | --- | --- | --- |
| `BID-01, BID-02, BID-04` | `BID_ACCEPTED` | `/topic/auctions/{auctionId}` | 작성 중 | [이벤트 명세](../../api/bid/events/bid-accepted.md) |

소유 목록에 있어도 상태가 `확정`이 아닌 계약은 확정된 것으로 가정해 구현하지 않는다.

## Allowed Changes

- `Bid` API Controller, WebSocket 진입점과 DTO
- `Bid` Application Service와 유스케이스
- `Bid` Domain Model, 정책과 이벤트
- `Bid` Infrastructure Adapter와 Repository 구현
- `Bid` 테스트
- `docs/api/bid/**` 명세

## Restricted Changes

- `src/main/java/com/ssafy/bidlive/**` 중 `bid` 밖의 도메인
- `src/test/java/com/ssafy/bidlive/**` 중 `bid` 밖의 테스트
- `docs/api/**` 중 `bid` 밖의 명세
- `AGENTS.md`, `docs/agents/**`, `docs/architecture/package-boundaries.md`
- `build.gradle`, `settings.gradle`, `src/main/resources/application.yml`
- 공용 인증·인가, 오류 응답과 직렬화 정책
- 다른 도메인의 DB 모델, Repository와 외부 연동

## Shared Changes

아래 대상은 수정 전에 파일, 이유, 영향과 최소 변경을 보고하고 승인을 받아야 한다.

| 대상 | 승인 조건 |
| --- | --- |
| `src/main/java/com/ssafy/bidlive/common/**` | 공통 코드 변경이 반드시 필요한 경우 |
| `src/main/resources/**` | 도메인 전용 리소스로 분리할 수 없는 경우 |
| `build.gradle`, `settings.gradle` | 승인된 의존성 또는 빌드 변경 |
| `src/main/resources/application.yml` | 공통 환경설정 계약 변경 |
| 다른 도메인의 공개 Application 계약 | 도메인 간 연동 계약 변경 |
| 다른 도메인의 `docs/api/**` | 여러 API 계약을 함께 변경해야 하는 경우 |
| DB migration | 다른 도메인이나 공용 스키마에 영향을 주는 경우 |

## Validation

```bash
./gradlew test
./gradlew build
```

## Completion Report

- 변경 파일이 모두 Owned Paths에 포함되는지
- 변경한 기능 ID와 API 명세
- 테스트와 빌드 결과
- 승인받은 Shared Changes
- scope 밖이라 수정하지 않은 문제
