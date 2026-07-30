package com.ssafy.bidlive.deal.api;

import java.time.Instant;

import com.ssafy.bidlive.deal.api.dto.MyDealListErrorResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 거래 목록 조회 예외를 명세의 HTTP 상태와 오류 응답으로 변환합니다. */
@RestControllerAdvice(assignableTypes = MyDealListController.class)
public class MyDealListExceptionHandler {

	@ExceptionHandler(InvalidDealListRequestException.class)
	public ResponseEntity<MyDealListErrorResponse> handle(InvalidDealListRequestException exception) {
		return ResponseEntity.badRequest()
			.body(new MyDealListErrorResponse(
				Instant.now(),
				HttpStatus.BAD_REQUEST.value(),
				"INVALID_DEAL_LIST_REQUEST",
				"%s 값이 올바르지 않습니다.".formatted(exception.getField())
			));
	}
}
