package com.ssafy.bidlive.auth.infrastructure.redis;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Optional;

import com.ssafy.bidlive.auth.application.OneTimeLoginCodeStore;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RedisOneTimeLoginCodeStore implements OneTimeLoginCodeStore {

	private static final String KEY_PREFIX = "auth:oauth2:login-code:";

	private final StringRedisTemplate redisTemplate;

	public RedisOneTimeLoginCodeStore(StringRedisTemplate redisTemplate) {
		this.redisTemplate = redisTemplate;
	}

	@Override
	public void save(String loginCode, Long memberId, Duration ttl) {
		redisTemplate.opsForValue().set(key(loginCode), memberId.toString(), ttl);
	}

	@Override
	public Optional<Long> consume(String loginCode) {
		String memberId = redisTemplate.opsForValue().getAndDelete(key(loginCode));
		return Optional.ofNullable(memberId).map(Long::valueOf);
	}

	private String key(String loginCode) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			byte[] hash = digest.digest(loginCode.getBytes(StandardCharsets.UTF_8));
			return KEY_PREFIX + HexFormat.of().formatHex(hash);
		} catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException("SHA-256 is not available", exception);
		}
	}
}
