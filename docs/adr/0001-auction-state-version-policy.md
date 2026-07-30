# ADR-001: 경매 `stateVersion` 생성·영속화 정책

- 상태: 승인됨
- 작성일: 2026-07-27
- 승인일: 2026-07-30
- 관련 Jira: [S15P11A704-253](https://ssafy.atlassian.net/browse/S15P11A704-253)
- 검토 Jira: [S15P11A704-500](https://ssafy.atlassian.net/browse/S15P11A704-500?focusedCommentId=199017)
- 후속 Jira: [S15P11A704-261](https://ssafy.atlassian.net/browse/S15P11A704-261), [S15P11A704-503](https://ssafy.atlassian.net/browse/S15P11A704-503)
- 결정 대상: BE2 재접속 스냅샷, 경매·입찰 실시간 이벤트, 프론트 재접속 처리

## 1. 배경

`GET /api/v1/auctions/{auctionId}/realtime-state`는 최초 입장과 재접속 때 서버 권위 상태와 경매별 단조 증가 `stateVersion`을 반환한다. 프론트는 구독 완료 전후에 수신한 이벤트를 버퍼링하고, 스냅샷보다 새로운 이벤트만 적용한다.

실시간 입찰 상태는 Redis Lua에서 원자적으로 변경된다. PostgreSQL에서 별도 버전을 증가시키면 Redis 상태와 DB 버전 사이에 분산 트랜잭션이 생기고, 같은 실시간 변경을 서로 다른 계량기가 표현하게 된다. 반대로 Redis만 사용하면 데이터 유실 후 버전이 0으로 되감길 수 있다.

따라서 실시간 계량기와 장애 복구용 영속 기록의 책임을 분리한다.

## 2. 결정 요약

1. 경매별 실시간 `stateVersion`의 source of truth는 Redis 경매 상태 Hash의 `version` 필드다.
2. 버전 증가는 Redis에서만 `HINCRBY` 또는 같은 효과의 Lua 연산으로 수행한다.
3. PostgreSQL의 `auction_room.state_version`은 마지막으로 확인한 Redis 버전을 저장하는 복구용 워터마크다.
4. PostgreSQL에서는 버전을 새로 발급하거나 `+ 1`하지 않고 `GREATEST(기존값, Redis값)`으로만 전진시킨다.
5. Redis 상태를 새로 만들 때 `version = 0`으로 고정하지 않고 PostgreSQL 워터마크를 초기값으로 사용한다.
6. 스냅샷은 실시간 이벤트와 같은 Redis Hash에서 `stateVersion`을 읽는다.
7. 버전은 감소하거나 재사용하면 안 되지만 연속일 필요는 없다. Redis 성공 후 DB 트랜잭션이 실패하여 번호가 건너뛰어도 정상이다.
8. WebSocket 공통 envelope은 `{type, data}`를 유지하며 버전 대상 이벤트의 `stateVersion`은 `data` 안에 둔다.
9. Outbox는 이벤트 전달 안정성을 위한 별도 선택지이며 `stateVersion` 생성의 필수 구성요소로 두지 않는다.
10. 접속자 수, 채팅, 질문 큐, 개인 mute처럼 독립적인 복구 기준이 있는 상태는 경매 `stateVersion`에 포함하지 않는다.

## 3. `stateVersion`의 의미

`stateVersion = N`은 다음을 뜻한다.

- 해당 경매 Redis 상태 Hash에서 마지막으로 발급된 버전이 N이다.
- 같은 경매 안에서만 비교할 수 있다.
- 이후 새 상태가 N보다 작은 버전을 사용하지 않는다.
- N보다 큰 번호가 곧바로 N+1일 필요는 없다.
- PostgreSQL 워터마크는 N과 같거나 과거 값일 수 있지만 N보다 앞서면 안 된다.

초깃값은 PostgreSQL 워터마크다. 신규 경매의 워터마크는 0이고, 복구되는 경매는 마지막으로 저장한 워터마크에서 다시 시작한다.

`stateVersion`은 JPA 낙관적 잠금용 `@Version`과 목적이 다르다. 엔티티 충돌 감지용 필드가 필요하면 별도 이름을 사용한다.

## 4. 버전 증가 대상

초기 구현에서 다음 변경이 Redis 버전을 증가시킨다.

| 변경 | 대표 이벤트 | Redis 상태 |
| --- | --- | --- |
| 입찰 접수 | `BID_ACCEPTED` | `bidCount`, `participantCount` |
| 경매 연장 | `AUCTION_EXTENDED` | `endAt`, `extensionCount` |
| 경매 종료·취소·유찰·정산 | `AUCTION_ENDED`, `AUCTION_CANCELED`, `AUCTION_NO_SALE`, `AUCTION_SETTLED` | `status`, 종료 관련 상태 |

입찰은 기존 `bid-process.lua`의 원자 처리 안에서 상태 변경과 버전 증가를 함께 수행한다. 연장과 종료도 같은 경매 상태 Hash를 대상으로 상태 변경과 `HINCRBY`를 원자적으로 수행한다.

`AUCTION_STARTED`는 Redis 상태 Hash를 만드는 사건이다. 새 Hash의 `version`은 PostgreSQL 워터마크에서 시작하며 시작 이벤트가 현재 버전을 전달하더라도 별도 증가시키지 않는다.

일시정지·재개 등 추가 상태 변경을 버전 대상에 넣으려면 해당 상태를 동일 Redis Hash와 재접속 스냅샷에서 복원할 수 있어야 한다. 이 조건을 충족하기 전에는 임의로 버전을 증가시키지 않는다.

## 5. 버전 비대상 상태

| 대상 | 제외 이유 | 중복·복구 기준 |
| --- | --- | --- |
| `TIME_SYNC` | 서버 권위 상태를 바꾸지 않는 보정 메시지 | 최신 `serverTime`, `endAt` 적용 |
| `VIEWER_COUNT` | Redis TTL 기반의 휘발성 집계 | 최신 값 적용, 재접속 시 ZSET 재집계 |
| `amIMuted`, `mutedUntil` | 사용자별 Redis TTL 상태 | 현재 TTL 조회 |
| `CHAT_MESSAGE` | 독립 메시지 스트림 | `messageId`, `clientMessageId` |
| 고정 공지 | 채팅 메시지 기반 독립 상태 | `messageId`, 공지 스냅샷 |
| 질문 큐 | 별도 PENDING 큐와 REST 복원 계약 | `questionId` |
| 개인 오류·검열 알림 | 사용자별 전달 | `correlationId`, `messageId` |
| 실시간 예측 분포 | 공개 스냅샷과 개인정보 노출 기준 미확정 | 필요하면 별도 버전 계약 사용 |

버전 비대상 이벤트는 버전 대상 이벤트와 섞여 도착할 수 있다. 프론트는 이 이벤트를 버전 연속성 검사에 포함하지 않고 각 행의 복구 기준으로 처리한다.

## 6. 저장 구조

### 6.1 Redis 계량기

경매별 실시간 상태와 버전은 하나의 Redis Hash에서 관리한다. 실제 Key 문자열은 공통 Redis Key 생성 객체 한 곳에서 만들며 Adapter나 문서 예시에서 중복 하드코딩하지 않는다.

주요 필드는 다음과 같다.

```text
status
endAt
reservePrice
sellerId
bidCount
participantCount
version
updatedAt
```

버전 대상 상태 변경은 해당 상태와 `version`을 하나의 Lua 실행 또는 원자 연산 안에서 갱신한다. Adapter마다 버전 Key나 필드 이름을 별도로 만들지 않는다.

### 6.2 PostgreSQL 워터마크

PostgreSQL에는 다음 컬럼을 둔다.

```sql
ALTER TABLE auction_room
    ADD COLUMN state_version BIGINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT chk_auction_room_state_version
        CHECK (state_version >= 0);
```

워터마크는 다음과 같이 갱신한다.

```sql
UPDATE auction_room
SET state_version = GREATEST(state_version, :redisVersion)
WHERE auction_room_id = :auctionId;
```

이 SQL은 버전을 발급하지 않는다. 더 오래된 Redis 버전을 전달해도 PostgreSQL 값이 감소하지 않게 한다.

## 7. 쓰기 처리 순서

입찰·연장·종료는 다음 순서를 사용한다.

```text
요청 검증
→ Redis에서 상태 변경과 version 증가
→ 증가한 version을 처리 결과로 반환
→ PostgreSQL 상태·입찰 영속화
→ 같은 DB 트랜잭션에서 워터마크를 GREATEST로 반영
→ DB COMMIT 이후 같은 version으로 WebSocket 이벤트 발행
```

예시 이벤트는 공통 `{type, data}` envelope을 유지한다.

```json
{
  "type": "BID_ACCEPTED",
  "data": {
    "stateVersion": 185,
    "bidCount": 8,
    "participantCount": 6,
    "vibeMessage": "입찰이 접수되었습니다"
  }
}
```

Redis 성공 후 PostgreSQL 트랜잭션이 실패하면 증가한 버전은 되돌리거나 재사용하지 않는다. 다음 성공 작업은 더 큰 버전을 사용하며 PostgreSQL 워터마크는 성공한 DB 트랜잭션에서 따라온다.

WebSocket 발행 재시도는 이미 발급된 `stateVersion`을 그대로 사용한다. 발행 시점에 새 버전을 만들지 않는다.

## 8. 스냅샷과 프론트 재접속 계약

스냅샷의 `stateVersion`, 타이머와 공개 입찰 집계는 같은 Redis 경매 상태 Hash에서 조회한다. `viewerCount`, 개인 mute, 채팅·공지 등 버전 비대상 상태는 각 저장소의 현재 값을 별도로 조합한다.

재접속 순서는 다음과 같다.

1. 필요한 STOMP Destination을 `receipt`와 함께 구독하고 이벤트 수신을 버퍼링한다.
2. 모든 RECEIPT를 받은 뒤 `GET /api/v1/auctions/{auctionId}/realtime-state`를 호출한다.
3. 버전 대상 이벤트에서 `event.data.stateVersion <= snapshot.stateVersion`인 항목을 폐기한다.
4. 더 큰 버전만 오름차순으로 적용한다.
5. 버전 번호가 건너뛰어도 누락으로 단정하지 않는다.
6. 감소하거나 이미 적용한 버전은 중복·역전으로 보고 폐기한다.
7. 버전 비대상 이벤트는 각 이벤트의 ID 또는 최신 값 덮어쓰기 규칙으로 처리한다.

## 9. 장애·복구 정책

### 애플리케이션 재시작

Redis Hash가 유지되어 있으면 현재 `version`을 그대로 사용한다. 애플리케이션 메모리에 별도 카운터를 두지 않는다.

### Redis 재시작·데이터 유실

Redis 상태를 재구성할 때 PostgreSQL `auction_room.state_version`을 새 Hash의 `version` 초기값으로 사용한다. 무조건 0으로 초기화하지 않는다.

버전 외의 입찰·참여 상태를 안전하게 재구성할 영속 데이터가 준비되지 않았다면 불완전한 Hash를 만들지 않고 `AUCTION_STATE_UNAVAILABLE`로 실패한다. 입찰 PostgreSQL 영속화는 `S15P11A704-503`에서 다룬다.

### PostgreSQL 워터마크 지연

Redis 버전이 PostgreSQL 워터마크보다 앞서는 것은 허용한다. 이후 정상 DB 트랜잭션이 더 큰 Redis 버전을 `GREATEST`로 반영한다. 워터마크가 Redis 버전을 앞서도록 애플리케이션에서 증가시키지는 않는다.

### 메시지 중복·역전

같거나 작은 버전의 이벤트는 폐기한다. 버전 공백은 Redis 성공 후 DB 실패 등으로 정상적으로 발생할 수 있으므로 공백만으로 재동기화를 반복하지 않는다.

## 10. 구현 경계

`S15P11A704-253`은 정책 확정 문서 작업이다. 실제 구현은 소유 도메인별 후속 이슈에서 진행한다.

| 구현 | 소유 영역 | 후속 작업 |
| --- | --- | --- |
| `auction_room.state_version` migration과 워터마크 저장·조회 | auction | 경매 영속화 이슈 |
| `bid-process.lua` version 반환과 입찰 영속화 | bid | `S15P11A704-503` |
| 연장·종료 Redis 버전 증가와 이벤트 전달 | auction·bid | 해당 경매 상태 변경 이슈 |
| Redis Hash 초기화 시 DB 워터마크 적용 | bid, auction 공개 계약 사용 | 초기화 후속 이슈 |
| realtime-state 조합과 응답 | common | `S15P11A704-261` |
| 버전 공백 허용 재생 규칙 | frontend | FE 후속 이슈 |

한 구현 작업에서 auction, bid, common Infrastructure를 직접 결합하지 않는다. 다른 도메인 정보가 필요하면 공개 Application 계약으로 연결한다.

## 11. 필수 검증

- [ ] 같은 경매의 동시 Redis 증가에서 중복 버전이 발생하지 않는다.
- [ ] 서로 다른 경매의 버전이 섞이지 않는다.
- [ ] 입찰 Lua 성공 결과가 증가한 version을 반환한다.
- [ ] 워터마크는 `GREATEST` 적용 후 감소하지 않는다.
- [ ] Redis Hash 초기화가 PostgreSQL 워터마크보다 작은 버전을 만들지 않는다.
- [ ] Redis 성공 후 DB 실패로 생긴 버전 공백을 다음 성공 작업이 재사용하지 않는다.
- [ ] 스냅샷과 실시간 이벤트가 같은 Redis Hash의 version을 사용한다.
- [ ] WebSocket 이벤트가 `{type, data}` envelope을 유지하고 `data.stateVersion`을 사용한다.
- [ ] `VIEWER_COUNT`, 개인 mute, 채팅 메시지가 경매 버전을 증가시키지 않는다.
- [ ] Redis 상태를 완전히 복구할 수 없을 때 `version = 0`인 빈 상태를 만들지 않는다.
- [ ] 이벤트와 로그에 타인의 입찰 금액·토큰·개인정보가 포함되지 않는다.

## 12. 대안과 기각 이유

### PostgreSQL을 버전 발급 source of truth로 사용

현재 hot path의 실제 상태 변경은 Redis Lua에서 먼저 일어난다. PostgreSQL에서 별도 번호를 발급하면 하나의 변경에 두 계량기가 생기고 분산 트랜잭션 없이는 일치시킬 수 없으므로 기각한다.

### Redis 버전을 영속 기록 없이 사용

Redis 데이터 유실 후 0부터 시작하면 이전 클라이언트가 본 버전보다 작아질 수 있으므로 기각한다. PostgreSQL 워터마크를 복구 기준으로 둔다.

### 버전 번호의 연속성을 요구

Redis 성공 후 PostgreSQL 실패 같은 정상 실패 경로에서도 번호가 소비될 수 있다. 프론트에 필요한 성질은 감소하지 않는 것이며 연속성은 아니므로 기각한다.

### WebSocket envelope 최상위에 `stateVersion` 추가

프로젝트의 공통 계약과 FE 구현이 `{type, data}`를 전제로 하므로 `stateVersion`은 버전 대상 이벤트의 `data`에 포함한다.

### 모든 Redis·개인 상태를 하나의 버전에 포함

접속·heartbeat·mute TTL마다 경매 전체 버전이 증가하고 사용자별 값을 하나의 전역 버전으로 정의할 수 없으므로 기각한다.

## 13. 결과

### 장점

- 실시간 상태 변경과 버전 증가가 같은 Redis 원자 연산에 포함된다.
- PostgreSQL 워터마크로 Redis 복구 시 버전 되감기를 막는다.
- 경매별 DB 행 잠금 없이 입찰 hot path의 버전을 발급할 수 있다.
- 기존 `{type, data}` WebSocket 계약을 유지한다.

### 비용

- Redis와 PostgreSQL 사이에 일시적인 버전 차이가 발생할 수 있다.
- 번호 공백을 정상으로 취급하도록 FE 재생 규칙을 변경해야 한다.
- 완전한 Redis 상태 복구에는 입찰·참여 정보의 PostgreSQL 영속화가 선행되어야 한다.
- 도메인별 후속 이슈에서 워터마크와 이벤트 전달을 각각 구현해야 한다.

## 14. 완료 조건

- [x] 경매별 버전 source of truth와 PostgreSQL 워터마크 역할이 결정되었다.
- [x] 버전 증가 대상과 증가 시점이 결정되었다.
- [x] Redis 성공 후 DB 실패에서 번호 공백을 허용하기로 결정했다.
- [x] 이벤트의 `data.stateVersion` 위치와 스냅샷 조회 기준이 결정되었다.
- [x] Redis 재구성 시 PostgreSQL 워터마크를 초기값으로 사용하기로 결정했다.
- [ ] 도메인별 후속 구현 이슈가 연결된다.
- [ ] FE가 버전 공백 허용 규칙을 반영한다.
