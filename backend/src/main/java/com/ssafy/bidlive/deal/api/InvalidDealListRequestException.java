package com.ssafy.bidlive.deal.api;

/** 거래 목록 조회의 쿼리 파라미터가 알아볼 수 없는 값일 때 */
public class InvalidDealListRequestException extends RuntimeException {

	private final transient String field;

	public InvalidDealListRequestException(String field, Throwable cause) {
		super(field, cause);
		this.field = field;
	}

	public String getField() {
		return field;
	}
}
