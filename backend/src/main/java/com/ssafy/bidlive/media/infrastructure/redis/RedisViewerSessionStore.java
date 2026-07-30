package com.ssafy.bidlive.media.infrastructure.redis;

import java.time.Instant;
import java.util.Objects;

import com.ssafy.bidlive.media.application.port.out.ViewerSessionStore;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;

/** 활성 STOMP 세션을 마지막 활동 시각 score를 가진 Redis ZSET으로 저장합니다. */
@Repository
public class RedisViewerSessionStore implements ViewerSessionStore {

	private final StringRedisTemplate redisTemplate;

	public RedisViewerSessionStore(StringRedisTemplate redisTemplate) {
		this.redisTemplate = Objects.requireNonNull(redisTemplate, "redisTemplate");
	}

	@Override
	public void record(
		long auctionId,
		String stompSessionId,
		Instant lastSeenAt
	) {
		Objects.requireNonNull(stompSessionId, "stompSessionId");
		Objects.requireNonNull(lastSeenAt, "lastSeenAt");

		redisTemplate.opsForZSet().add(
			MediaRedisKey.viewerSessions(auctionId),
			stompSessionId,
			lastSeenAt.toEpochMilli()
		);
	}

	@Override
	public void remove(long auctionId, String stompSessionId) {
		Objects.requireNonNull(stompSessionId, "stompSessionId");

		redisTemplate.opsForZSet().remove(
			MediaRedisKey.viewerSessions(auctionId),
			stompSessionId
		);
	}

	@Override
	public long count(long auctionId) {
		Long count = redisTemplate.opsForZSet().zCard(
			MediaRedisKey.viewerSessions(auctionId)
		);
		return count == null ? 0L : count;
	}
}
