package com.ssafy.bidlive.bid.infrastructure.redis;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;

import com.ssafy.bidlive.auction.domain.AuctionCanceledEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * 강제 종료가 실시간 입력을 실제로 막는지 검증한다. 스크립트가 읽는 Key·필드와 한 글자라도
 * 어긋나면 종료된 방에 입찰이 계속 접수되고 그 홀드는 아무도 풀지 않는다(S15P11A704-537).
 *
 * <p>쓰는 값이 실제로 게이트를 닫는지는 여기서 알 수 없다 — 그건
 * {@link RedisAuctionStateCloserIntegrationTest}가 실제 Lua로 확인한다.
 */
class RedisAuctionStateCloserTest {

	private static final AuctionCanceledEvent EVENT = new AuctionCanceledEvent(
		100L, "ADMIN_FORCE_END", Instant.parse("2026-07-31T11:02:13Z")
	);

	private StringRedisTemplate redisTemplate;
	private HashOperations<String, Object, Object> hashOperations;
	private RedisAuctionStateCloser closer;

	@SuppressWarnings("unchecked")
	@BeforeEach
	void setUp() {
		redisTemplate = mock(StringRedisTemplate.class);
		hashOperations = mock(HashOperations.class);
		when(redisTemplate.opsForHash()).thenReturn(hashOperations);
		closer = new RedisAuctionStateCloser(redisTemplate);
	}

	@Test
	void closesTheStatusFieldTheBidScriptGatesOn() {
		closer.onAuctionCanceled(EVENT);

		verify(hashOperations).put("bid:{bid}:auction:100:state", "status", "ENDED");
	}

	/** `endAt`은 **예정** 마감이라 실시간 화면·집계가 그대로 읽어야 한다 — 종료가 덮어쓰지 않는다 */
	@Test
	void touchesNothingButStatus() {
		closer.onAuctionCanceled(EVENT);

		verify(hashOperations).put("bid:{bid}:auction:100:state", "status", "ENDED");
		verifyNoMoreInteractions(hashOperations);
	}
}
