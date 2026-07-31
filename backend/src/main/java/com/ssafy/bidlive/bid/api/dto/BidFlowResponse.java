package com.ssafy.bidlive.bid.api.dto;

import java.time.OffsetDateTime;
import java.util.List;

/** 종료된 경매의 기준가·최종가와 시간순 입찰 흐름을 표현한다. */
public record BidFlowResponse(
	long auctionId,
	long reservePrice,
	long finalPrice,
	List<Item> items
) {

	public record Item(
		String bidderLabel,
		long amount,
		OffsetDateTime submittedAt
	) {
	}
}
