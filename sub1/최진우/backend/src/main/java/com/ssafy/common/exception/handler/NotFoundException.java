package com.ssafy.common.exception.handler;

/**
 * 요청한 리소스를 찾을 수 없는 경우 발생시키는 예외.
 */
public class NotFoundException extends RuntimeException {
	private static final long serialVersionUID = 1L;

	public NotFoundException(String message) {
		super(message);
	}
}
