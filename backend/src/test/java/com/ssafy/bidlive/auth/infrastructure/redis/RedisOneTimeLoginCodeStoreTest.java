package com.ssafy.bidlive.auth.infrastructure.redis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

@ExtendWith(MockitoExtension.class)
class RedisOneTimeLoginCodeStoreTest {

	@Mock
	private StringRedisTemplate redisTemplate;

	@Mock
	private ValueOperations<String, String> valueOperations;

	private RedisOneTimeLoginCodeStore store;

	@BeforeEach
	void setUp() {
		when(redisTemplate.opsForValue()).thenReturn(valueOperations);
		store = new RedisOneTimeLoginCodeStore(redisTemplate);
	}

	@Test
	void storesOnlyHashedCodeKeyWithShortTtl() {
		Duration ttl = Duration.ofMinutes(2);

		store.save("plain-one-time-login-code", 42L, ttl);

		ArgumentCaptor<String> keyCaptor = ArgumentCaptor.forClass(String.class);
		verify(valueOperations).set(keyCaptor.capture(), eq("42"), eq(ttl));
		assertThat(keyCaptor.getValue())
			.startsWith("auth:oauth2:login-code:")
			.doesNotContain("plain-one-time-login-code");
	}

	@Test
	void consumesCodeWithAtomicGetAndDelete() {
		when(valueOperations.getAndDelete(
			"auth:oauth2:login-code:2bb80d537b1da3e38bd30361aa855686bde0eacd"
				+ "7162fef6a25fe97bf527a25b"
		)).thenReturn("77");

		Optional<Long> memberId = store.consume("secret");

		assertThat(memberId).contains(77L);
	}
}
