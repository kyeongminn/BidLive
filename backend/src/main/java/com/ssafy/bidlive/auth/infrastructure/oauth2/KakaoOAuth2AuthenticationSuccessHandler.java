package com.ssafy.bidlive.auth.infrastructure.oauth2;

import java.io.IOException;

import com.ssafy.bidlive.auth.application.OAuthMemberProvisioningException;
import com.ssafy.bidlive.auth.application.OAuthMemberProvisioningService;
import com.ssafy.bidlive.auth.application.OneTimeLoginCodeService;
import com.ssafy.bidlive.auth.domain.OAuth2CallbackErrorCode;
import com.ssafy.bidlive.auth.domain.SocialProvider;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class KakaoOAuth2AuthenticationSuccessHandler implements AuthenticationSuccessHandler {

	private static final String KAKAO_REGISTRATION_ID = "kakao";

	private final OAuthMemberProvisioningService memberProvisioningService;
	private final OneTimeLoginCodeService loginCodeService;
	private final OAuth2CallbackProperties properties;

	public KakaoOAuth2AuthenticationSuccessHandler(
		OAuthMemberProvisioningService memberProvisioningService,
		OneTimeLoginCodeService loginCodeService,
		OAuth2CallbackProperties properties
	) {
		this.memberProvisioningService = memberProvisioningService;
		this.loginCodeService = loginCodeService;
		this.properties = properties;
	}

	@Override
	public void onAuthenticationSuccess(
		HttpServletRequest request,
		HttpServletResponse response,
		Authentication authentication
	) throws IOException {
		String providerUserId;
		try {
			providerUserId = extractKakaoUserId(authentication);
		} catch (IllegalArgumentException exception) {
			clearSessionAndRedirect(
				request,
				response,
				failureUri(OAuth2CallbackErrorCode.OAUTH_AUTHENTICATION_FAILED)
			);
			return;
		}

		try {
			Long memberId = memberProvisioningService
				.findOrCreate(SocialProvider.KAKAO, providerUserId)
				.memberId();
			String loginCode = loginCodeService.issue(memberId, properties.loginCodeTtl());

			clearSessionAndRedirect(request, response, successUri(loginCode));
		} catch (OAuthMemberProvisioningException exception) {
			clearSessionAndRedirect(request, response, failureUri(exception.getErrorCode()));
		} catch (RuntimeException exception) {
			clearSessionAndRedirect(
				request,
				response,
				failureUri(OAuth2CallbackErrorCode.OAUTH_MEMBER_CREATION_FAILED)
			);
		}
	}

	private String extractKakaoUserId(Authentication authentication) {
		if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)
			|| !KAKAO_REGISTRATION_ID.equals(oauthToken.getAuthorizedClientRegistrationId())) {
			throw new IllegalArgumentException("Unsupported OAuth provider");
		}

		OAuth2User principal = oauthToken.getPrincipal();
		Object id = principal.getAttribute("id");
		if (id == null || id.toString().isBlank()) {
			throw new IllegalArgumentException("Kakao user id is missing");
		}
		return id.toString();
	}

	private String successUri(String loginCode) {
		return UriComponentsBuilder.fromUri(properties.frontendCallbackUri())
			.queryParam("code", loginCode)
			.build()
			.encode()
			.toUriString();
	}

	private String failureUri(OAuth2CallbackErrorCode errorCode) {
		return UriComponentsBuilder.fromUri(properties.frontendCallbackUri())
			.queryParam("error", errorCode.name())
			.build()
			.encode()
			.toUriString();
	}

	private void clearSessionAndRedirect(
		HttpServletRequest request,
		HttpServletResponse response,
		String redirectUri
	) throws IOException {
		OAuth2SessionCleaner.clear(request);
		response.sendRedirect(redirectUri);
	}
}
