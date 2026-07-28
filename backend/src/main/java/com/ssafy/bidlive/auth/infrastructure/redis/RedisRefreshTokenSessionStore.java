package com.ssafy.bidlive.auth.infrastructure.redis;

import java.time.Duration;
import java.util.List;

import com.ssafy.bidlive.auth.application.RefreshTokenSessionStore;
import com.ssafy.bidlive.auth.application.VerifiedRefreshToken;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Repository;

/** Refresh Token 세션을 TTL로 저장하고 기존 세션 폐기와 교체를 원자적으로 수행한다. */
@Repository
public class RedisRefreshTokenSessionStore implements RefreshTokenSessionStore {

	private static final DefaultRedisScript<Long> ROTATE_SCRIPT =
		new DefaultRedisScript<>(
			"""
				local currentMemberId = redis.call('GET', KEYS[1])
				if not currentMemberId or currentMemberId ~= ARGV[1] then
					return 0
				end
				redis.call('DEL', KEYS[1])
				redis.call('SET', KEYS[2], ARGV[2], 'PX', ARGV[3])
				return 1
				""",
			Long.class
		);

	private final StringRedisTemplate redisTemplate;

	public RedisRefreshTokenSessionStore(StringRedisTemplate redisTemplate) {
		this.redisTemplate = redisTemplate;
	}

	@Override
	public void save(VerifiedRefreshToken token, Duration ttl) {
		redisTemplate.opsForValue().set(
			RefreshTokenRedisKey.from(token),
			token.memberId().toString(),
			ttl
		);
	}

	@Override
	public boolean matches(VerifiedRefreshToken token) {
		String storedMemberId = redisTemplate.opsForValue()
			.get(RefreshTokenRedisKey.from(token));
		return token.memberId().toString().equals(storedMemberId);
	}

	@Override
	public boolean rotate(
		VerifiedRefreshToken currentToken,
		VerifiedRefreshToken replacementToken,
		Duration replacementTtl
	) {
		if (!currentToken.memberId().equals(replacementToken.memberId())) {
			return false;
		}

		Long result = redisTemplate.execute(
			ROTATE_SCRIPT,
			List.of(
				RefreshTokenRedisKey.from(currentToken),
				RefreshTokenRedisKey.from(replacementToken)
			),
			currentToken.memberId().toString(),
			replacementToken.memberId().toString(),
			Long.toString(replacementTtl.toMillis())
		);
		return Long.valueOf(1L).equals(result);
	}

	@Override
	public void delete(VerifiedRefreshToken token) {
		redisTemplate.delete(RefreshTokenRedisKey.from(token));
	}
}
