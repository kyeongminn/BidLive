package com.ssafy.common.exception.handler;

/**
 * 이미 존재하는 아이디로 회원가입을 시도한 경우 발생시키는 예외.
 */
public class DuplicateUserIdException extends RuntimeException {
	private static final long serialVersionUID = 1L;

	public DuplicateUserIdException(String message) {
		super(message);
	}
}
