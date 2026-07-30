package com.ssafy.bidlive.deal.api.dto;

import java.time.Instant;

/** 거래 목록 조회 오류 응답. 다른 엔드포인트와 같은 모양이다 */
public record MyDealListErrorResponse(Instant timestamp, int status, String code, String message) {
}
