package com.ssafy.bidlive.bid.infrastructure.redis;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

import com.ssafy.bidlive.auction.domain.AuctionStartedEvent;
import com.ssafy.bidlive.common.support.redis.RealtimeAuctionRedisKey;
import org.springframework.core.annotation.Order;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 방송이 시작되면 실시간 경매 상태 Hash를 만든다 (ROOM-05 처리 흐름의 "Redis 실시간 경매 상태 초기화").
 *
 * <p>**이 Hash가 없으면 시작된 방인데도 입찰이 전부 거절된다.** `bid-process.lua`가 첫 줄에서
 * `EXISTS`로 상태 Hash를 확인하고 없으면 `AUCTION_NOT_FOUND`를 돌려주기 때문이다 — Postgres에는
 * 방이 `LIVE`로 있는데 입찰만 "그런 경매 없음"이라고 답하는 상태가 된다.
 *
 * <p>경매 도메인이 Redis Key를 직접 쓰지 않고 **사실(이벤트)만 발행하고 입찰 도메인이 자기 Key를
 * 만드는** 구조다. 경매 쪽이 입찰 스크립트의 필드 이름·타입을 알게 되면, 스크립트가 바뀔 때 조용히
 * 갈린다. 커밋 이후에만 수신하므로 롤백된 시작은 Redis에도 남지 않는다.
 *
 * <p>채우는 필드는 실시간 입찰과 연장 판정이 읽는 것들이다:
 * `status`·`endAt`·`reservePrice`·`sellerId`와 집계·연장 횟수·버전 초기값.
 * `member-bids` 같은 나머지 Key는 스크립트가 필요할 때 만든다.
 */
@Component
@Order(RedisAuctionStateInitializer.LISTENER_ORDER)
public class RedisAuctionStateInitializer {

	/**
	 * `AUCTION_STARTED` 구독자 중 **가장 먼저** 돈다. 브로드캐스트보다 앞이어야 한다.
	 *
	 * <p>스프링은 커밋 후 리스너를 순차 호출하고, 앞선 리스너가 던지면 뒤는 실행되지 않는다.
	 * 그래서 Redis가 죽었을 때 결과가 순서에 따라 갈린다.
	 * <ul>
	 *   <li>초기화 먼저(지금) — 실패하면 브로드캐스트도 안 나간다. DB만 `LIVE`고 대기방은 그대로라
	 *       "시작이 안 됐다"로 보인다. 되돌릴 수 있는 쪽이다
	 *   <li>브로드캐스트 먼저 — 전원이 라이브로 넘어갔는데 상태 Hash가 없어 **모든 입찰이
	 *       `AUCTION_NOT_FOUND`로 거절된다.** 사용자는 이유를 알 수 없다
	 * </ul>
	 *
	 * <p>순서를 명시하지 않으면 빈 등록 순서에 달려 둘 중 어디로 떨어질지 코드로 알 수 없다.
	 * **이 값을 브로드캐스트보다 크게 바꾸면 위 두 번째 상태가 된다** (MR !204 리뷰).
	 */
	static final int LISTENER_ORDER = 0;

	private static final String LIVE_STATUS = "LIVE";

	private final StringRedisTemplate redisTemplate;

	public RedisAuctionStateInitializer(StringRedisTemplate redisTemplate) {
		this.redisTemplate = Objects.requireNonNull(redisTemplate, "redisTemplate");
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onAuctionStarted(AuctionStartedEvent event) {
		Map<String, String> state = new LinkedHashMap<>();
		state.put("status", LIVE_STATUS);
		// 스크립트가 `tonumber`로 읽고 요청 시각과 비교하므로 epoch millis다
		state.put("endAt", String.valueOf(event.endAt().toEpochMilli()));
		state.put("reservePrice", String.valueOf(event.reservePrice()));
		state.put("sellerId", String.valueOf(event.sellerId()));
		state.put("bidCount", "0");
		state.put("participantCount", "0");
		state.put("extensionCount", "0");
		state.put("version", "0");
		state.put("updatedAt", event.startedAt().toString());

		redisTemplate.opsForHash()
			.putAll(RealtimeAuctionRedisKey.auctionStateKey(event.auctionId()), state);
	}
}
