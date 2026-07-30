package com.ssafy.bidlive.bid.infrastructure.redis;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;

import com.ssafy.bidlive.auction.domain.AuctionStartedEvent;
import com.ssafy.bidlive.common.support.redis.RealtimeAuctionRedisKey;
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
 * <p>채우는 필드는 `bid-process.lua`가 읽는 것들이다: `status`·`endAt`·`reservePrice`·`sellerId`와
 * 집계·버전 초기값. `member-bids` 같은 나머지 Key는 스크립트가 필요할 때 만든다.
 */
@Component
public class RedisAuctionStateInitializer {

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
		state.put("version", "0");
		state.put("updatedAt", event.startedAt().toString());

		redisTemplate.opsForHash()
			.putAll(RealtimeAuctionRedisKey.auctionStateKey(event.auctionId()), state);
	}
}
