package com.ssafy.bidlive.auth.application;

import java.time.Duration;
import java.util.Optional;

public interface OneTimeLoginCodeStore {

	void save(String loginCode, Long memberId, Duration ttl);

	Optional<Long> consume(String loginCode);
}
