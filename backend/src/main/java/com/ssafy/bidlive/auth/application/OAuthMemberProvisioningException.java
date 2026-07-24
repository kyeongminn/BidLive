package com.ssafy.bidlive.auth.application;

import com.ssafy.bidlive.auth.domain.OAuth2CallbackErrorCode;

public class OAuthMemberProvisioningException extends RuntimeException {

	private final OAuth2CallbackErrorCode errorCode;

	private OAuthMemberProvisioningException(
		OAuth2CallbackErrorCode errorCode,
		String message,
		Throwable cause
	) {
		super(message, cause);
		this.errorCode = errorCode;
	}

	public static OAuthMemberProvisioningException socialAccountConflict(Throwable cause) {
		return new OAuthMemberProvisioningException(
			OAuth2CallbackErrorCode.SOCIAL_ACCOUNT_CONFLICT,
			"동일한 카카오 계정 연결 정보가 이미 존재합니다.",
			cause
		);
	}

	public static OAuthMemberProvisioningException memberCreationFailed(Throwable cause) {
		return new OAuthMemberProvisioningException(
			OAuth2CallbackErrorCode.OAUTH_MEMBER_CREATION_FAILED,
			"OAuth 회원과 지갑을 생성하지 못했습니다.",
			cause
		);
	}

	public OAuth2CallbackErrorCode getErrorCode() {
		return errorCode;
	}
}
