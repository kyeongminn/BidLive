package com.ssafy.bidlive.auth.application;

import java.time.Duration;

public interface RefreshTokenSessionStore {

	void save(VerifiedRefreshToken token, Duration ttl);

	boolean matches(VerifiedRefreshToken token);

	boolean rotate(
		VerifiedRefreshToken currentToken,
		VerifiedRefreshToken replacementToken,
		Duration replacementTtl
	);

	void delete(VerifiedRefreshToken token);
}
