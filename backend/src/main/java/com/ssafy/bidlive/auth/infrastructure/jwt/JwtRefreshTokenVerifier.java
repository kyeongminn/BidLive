package com.ssafy.bidlive.auth.infrastructure.jwt;

import java.util.regex.Pattern;

import com.ssafy.bidlive.auth.application.RefreshTokenVerificationException;
import com.ssafy.bidlive.auth.application.RefreshTokenVerifier;
import com.ssafy.bidlive.auth.application.VerifiedRefreshToken;
import com.ssafy.bidlive.common.security.JwtProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import org.springframework.stereotype.Component;

/** 자체 JWT의 서명·만료·발급자와 Refresh Token 전용 클레임을 검증한다. */
@Component
public class JwtRefreshTokenVerifier implements RefreshTokenVerifier {

	private static final String TOKEN_TYPE_CLAIM = "tokenType";
	private static final String REFRESH_TOKEN_TYPE = "REFRESH";
	private static final Pattern TOKEN_ID_PATTERN =
		Pattern.compile("^[A-Za-z0-9_-]{1,128}$");

	private final JwtProperties properties;

	public JwtRefreshTokenVerifier(JwtProperties properties) {
		this.properties = properties;
	}

	@Override
	public VerifiedRefreshToken verify(String refreshToken) {
		try {
			Claims claims = Jwts.parser()
				.verifyWith(properties.signingKey())
				.requireIssuer(properties.issuer())
				.require(TOKEN_TYPE_CLAIM, REFRESH_TOKEN_TYPE)
				.build()
				.parseSignedClaims(refreshToken)
				.getPayload();

			Long memberId = Long.valueOf(claims.getSubject());
			String tokenId = claims.getId();
			if (tokenId == null || !TOKEN_ID_PATTERN.matcher(tokenId).matches()) {
				throw new IllegalArgumentException("Refresh token ID is invalid");
			}
			return new VerifiedRefreshToken(memberId, tokenId);
		} catch (ExpiredJwtException exception) {
			throw new RefreshTokenVerificationException(
				RefreshTokenVerificationException.Reason.EXPIRED,
				exception
			);
		} catch (JwtException | IllegalArgumentException exception) {
			throw new RefreshTokenVerificationException(
				RefreshTokenVerificationException.Reason.INVALID,
				exception
			);
		}
	}
}
