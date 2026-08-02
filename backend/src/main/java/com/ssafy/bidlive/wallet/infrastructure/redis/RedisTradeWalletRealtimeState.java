package com.ssafy.bidlive.wallet.infrastructure.redis;

import java.util.List;

import com.ssafy.bidlive.common.support.redis.RealtimeWalletRedisKey;
import com.ssafy.bidlive.wallet.application.TradeWalletRealtimeState;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Repository;

/** Redis의 회원 전역 TRADE 가용액과 홀드액을 한 번만 함께 초기화한다. */
@Repository
public class RedisTradeWalletRealtimeState
	implements TradeWalletRealtimeState {

	private static final long ALREADY_INITIALIZED = 0L;
	private static final long INITIALIZED = 1L;
	private static final long NOT_INITIALIZED = 2L;
	private static final long PARTIAL_STATE = -1L;
	private static final DefaultRedisScript<Long> INITIALIZE_SCRIPT =
		createScript();

	private final StringRedisTemplate redisTemplate;

	public RedisTradeWalletRealtimeState(
		StringRedisTemplate redisTemplate
	) {
		this.redisTemplate = redisTemplate;
	}

	@Override
	public boolean isInitialized(Long memberId) {
		validateMemberId(memberId);
		Long result = execute(memberId.toString());
		if (result == ALREADY_INITIALIZED) {
			return true;
		}
		if (result == NOT_INITIALIZED) {
			return false;
		}
		validateCommonResult(result);
		throw unknownResult(result);
	}

	@Override
	public void initializeIfAbsent(
		Long memberId,
		long availableBalance,
		long heldBalance
	) {
		validate(memberId, availableBalance, heldBalance);

		Long result = execute(
			memberId.toString(),
			Long.toString(availableBalance),
			Long.toString(heldBalance)
		);
		validateCommonResult(result);
		if (result != INITIALIZED && result != ALREADY_INITIALIZED) {
			throw unknownResult(result);
		}
	}

	private void validate(
		Long memberId,
		long availableBalance,
		long heldBalance
	) {
		validateMemberId(memberId);
		if (availableBalance < 0 || heldBalance < 0) {
			throw new IllegalArgumentException(
				"TRADE wallet balances must not be negative"
			);
		}
	}

	private void validateMemberId(Long memberId) {
		if (memberId == null || memberId <= 0) {
			throw new IllegalArgumentException("memberId must be positive");
		}
	}

	private Long execute(String... arguments) {
		return redisTemplate.execute(
			INITIALIZE_SCRIPT,
			List.of(
				RealtimeWalletRedisKey.tradeAvailableBalancesKey(),
				RealtimeWalletRedisKey.tradeHeldBalancesKey()
			),
			(Object[]) arguments
		);
	}

	private void validateCommonResult(Long result) {
		if (result == null) {
			throw new IllegalStateException(
				"Redis returned no TRADE wallet initialization result"
			);
		}
		if (result == PARTIAL_STATE) {
			throw new IllegalStateException(
				"Redis TRADE wallet balances are partially initialized"
			);
		}
	}

	private IllegalStateException unknownResult(Long result) {
		return new IllegalStateException(
			"Redis returned an unknown TRADE wallet initialization result: "
				+ result
		);
	}

	private static DefaultRedisScript<Long> createScript() {
		DefaultRedisScript<Long> script = new DefaultRedisScript<>();
		script.setLocation(
			new ClassPathResource(
				"redis/lua/trade-wallet-initialize.lua"
			)
		);
		script.setResultType(Long.class);
		return script;
	}
}
