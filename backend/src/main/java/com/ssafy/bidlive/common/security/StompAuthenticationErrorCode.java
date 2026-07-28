package com.ssafy.bidlive.common.security;

/** STOMP 인증 실패를 클라이언트에 안정적으로 전달하기 위한 공개 오류 코드입니다. */
public enum StompAuthenticationErrorCode {
	AUTH_INVALID,
	AUTH_EXPIRED
}
