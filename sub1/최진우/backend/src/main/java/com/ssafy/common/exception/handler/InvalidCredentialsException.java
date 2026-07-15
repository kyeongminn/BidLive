package com.ssafy.common.exception.handler;

/**
 * 아이디가 없거나 비밀번호가 일치하지 않는 경우 발생시키는 예외.
 */
public class InvalidCredentialsException extends RuntimeException {
	private static final long serialVersionUID = 1L;

	public InvalidCredentialsException(String message) {
		super(message);
	}
}
