package com.ssafy.bidlive.auth.application;

import static com.ssafy.bidlive.auth.domain.AccessTokenRefreshErrorCode.MEMBER_UNAVAILABLE;
import static com.ssafy.bidlive.auth.domain.AccessTokenRefreshErrorCode.REFRESH_TOKEN_EXPIRED;
import static com.ssafy.bidlive.auth.domain.AccessTokenRefreshErrorCode.REFRESH_TOKEN_INVALID;
import static com.ssafy.bidlive.auth.domain.AccessTokenRefreshErrorCode.REFRESH_TOKEN_MISSING;

import java.time.Duration;

import com.ssafy.bidlive.common.security.JwtTokenProvider;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.domain.MemberStatus;
import com.ssafy.bidlive.member.infrastructure.persistence.MemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Refresh Token과 서버 세션을 검증하고 토큰을 회전해 새 Access Token을 발급한다. */
@Service
public class AccessTokenRefreshService {

	private final RefreshTokenVerifier refreshTokenVerifier;
	private final RefreshTokenSessionStore refreshTokenSessionStore;
	private final MemberRepository memberRepository;
	private final JwtTokenProvider jwtTokenProvider;

	public AccessTokenRefreshService(
		RefreshTokenVerifier refreshTokenVerifier,
		RefreshTokenSessionStore refreshTokenSessionStore,
		MemberRepository memberRepository,
		JwtTokenProvider jwtTokenProvider
	) {
		this.refreshTokenVerifier = refreshTokenVerifier;
		this.refreshTokenSessionStore = refreshTokenSessionStore;
		this.memberRepository = memberRepository;
		this.jwtTokenProvider = jwtTokenProvider;
	}

	@Transactional(readOnly = true)
	public AccessTokenRefreshResult refresh(String refreshToken) {
		if (refreshToken == null || refreshToken.isBlank()) {
			throw new AccessTokenRefreshException(REFRESH_TOKEN_MISSING);
		}

		VerifiedRefreshToken currentToken = verifyOrThrow(refreshToken);
		if (!refreshTokenSessionStore.matches(currentToken)) {
			throw new AccessTokenRefreshException(REFRESH_TOKEN_INVALID);
		}

		Member member = memberRepository.findById(currentToken.memberId())
			.filter(candidate -> candidate.getStatus() == MemberStatus.ACTIVE)
			.orElseThrow(() -> new AccessTokenRefreshException(MEMBER_UNAVAILABLE));

		JwtTokenProvider.IssuedTokens tokens = jwtTokenProvider.issue(member);
		VerifiedRefreshToken replacementToken = verifyOrThrow(tokens.refreshToken());
		if (!currentToken.memberId().equals(replacementToken.memberId())) {
			throw new AccessTokenRefreshException(REFRESH_TOKEN_INVALID);
		}

		boolean rotated = refreshTokenSessionStore.rotate(
			currentToken,
			replacementToken,
			tokens.refreshTokenTtl()
		);
		if (!rotated) {
			throw new AccessTokenRefreshException(REFRESH_TOKEN_INVALID);
		}

		return new AccessTokenRefreshResult(
			tokens.accessToken(),
			tokens.refreshToken(),
			tokens.accessTokenTtl(),
			tokens.refreshTokenTtl()
		);
	}

	private VerifiedRefreshToken verifyOrThrow(String refreshToken) {
		try {
			return refreshTokenVerifier.verify(refreshToken);
		} catch (RefreshTokenVerificationException exception) {
			if (exception.getReason() == RefreshTokenVerificationException.Reason.EXPIRED) {
				throw new AccessTokenRefreshException(REFRESH_TOKEN_EXPIRED);
			}
			throw new AccessTokenRefreshException(REFRESH_TOKEN_INVALID);
		}
	}

	public record AccessTokenRefreshResult(
		String accessToken,
		String refreshToken,
		Duration accessTokenTtl,
		Duration refreshTokenTtl
	) {
	}
}
