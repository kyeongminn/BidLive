package com.ssafy.bidlive.auth.application;

import java.time.Duration;
import java.util.regex.Pattern;

import com.ssafy.bidlive.auth.domain.OAuthTokenExchangeErrorCode;
import com.ssafy.bidlive.common.security.JwtTokenProvider;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.domain.MemberRole;
import com.ssafy.bidlive.member.domain.MemberStatus;
import com.ssafy.bidlive.member.infrastructure.persistence.MemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OAuthTokenExchangeService {

	private static final Pattern LOGIN_CODE_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{43}$");

	private final OneTimeLoginCodeService loginCodeService;
	private final MemberRepository memberRepository;
	private final JwtTokenProvider jwtTokenProvider;

	public OAuthTokenExchangeService(
		OneTimeLoginCodeService loginCodeService,
		MemberRepository memberRepository,
		JwtTokenProvider jwtTokenProvider
	) {
		this.loginCodeService = loginCodeService;
		this.memberRepository = memberRepository;
		this.jwtTokenProvider = jwtTokenProvider;
	}

	@Transactional(readOnly = true)
	public OAuthTokenExchangeResult exchange(String loginCode) {
		validateLoginCode(loginCode);

		LoginCodeConsumeResult consumeResult = loginCodeService.consume(loginCode);
		Long memberId = memberIdOrThrow(consumeResult);
		Member member = memberRepository.findById(memberId)
			.orElseThrow(() -> new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.MEMBER_NOT_FOUND
			));

		if (member.getStatus() == MemberStatus.WITHDRAWN) {
			throw new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.MEMBER_NOT_AVAILABLE
			);
		}

		JwtTokenProvider.IssuedTokens tokens = jwtTokenProvider.issue(member);
		boolean onboardingRequired =
			member.getNickname() == null || member.getNickname().isBlank();

		return new OAuthTokenExchangeResult(
			tokens.accessToken(),
			tokens.refreshToken(),
			tokens.accessTokenTtl(),
			tokens.refreshTokenTtl(),
			new MemberSummary(
				member.getId(),
				member.getNickname(),
				onboardingRequired,
				member.getStatus(),
				member.getRole()
			)
		);
	}

	private void validateLoginCode(String loginCode) {
		if (loginCode == null || !LOGIN_CODE_PATTERN.matcher(loginCode).matches()) {
			throw new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.INVALID_LOGIN_CODE
			);
		}
	}

	private Long memberIdOrThrow(LoginCodeConsumeResult consumeResult) {
		return switch (consumeResult.status()) {
			case CONSUMED -> consumeResult.memberId();
			case ALREADY_USED -> throw new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.LOGIN_CODE_ALREADY_USED
			);
			case EXPIRED -> throw new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.LOGIN_CODE_EXPIRED
			);
			case NOT_FOUND -> throw new OAuthTokenExchangeException(
				OAuthTokenExchangeErrorCode.INVALID_LOGIN_CODE
			);
		};
	}

	public record OAuthTokenExchangeResult(
		String accessToken,
		String refreshToken,
		Duration accessTokenTtl,
		Duration refreshTokenTtl,
		MemberSummary member
	) {
	}

	public record MemberSummary(
		Long memberId,
		String nickname,
		boolean onboardingRequired,
		MemberStatus status,
		MemberRole role
	) {
	}
}
