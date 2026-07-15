package com.ssafy.common.exception.handler;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.ssafy.common.model.response.BaseResponseBody;

/**
 * API 요청 처리 중 발생한 예외를 프론트엔드가 기대하는 응답 바디로 변환한다.
 */
@RestControllerAdvice(basePackages = "com.ssafy.api.controller")
public class ApiExceptionHandler {

	/** @Valid 검증 실패. 첫 번째 위반 항목의 메시지를 그대로 전달한다. */
	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<BaseResponseBody> handleValidation(MethodArgumentNotValidException ex) {
		String message = ex.getBindingResult().getFieldErrors().stream()
				.findFirst()
				.map(error -> error.getDefaultMessage())
				.orElse("입력값이 올바르지 않습니다.");
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(BaseResponseBody.of(400, message));
	}

	@ExceptionHandler(DuplicateUserIdException.class)
	public ResponseEntity<BaseResponseBody> handleDuplicateUserId(DuplicateUserIdException ex) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(BaseResponseBody.of(409, ex.getMessage()));
	}

	@ExceptionHandler(InvalidCredentialsException.class)
	public ResponseEntity<BaseResponseBody> handleInvalidCredentials(InvalidCredentialsException ex) {
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(BaseResponseBody.of(401, ex.getMessage()));
	}

	@ExceptionHandler(NotFoundException.class)
	public ResponseEntity<BaseResponseBody> handleNotFound(NotFoundException ex) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(BaseResponseBody.of(404, ex.getMessage()));
	}
}
