package com.ssafy.bidlive.auction.api.dto;

import java.time.OffsetDateTime;

/** 판매자 연장 전후의 마감 시각과 남은 연장 가능 횟수를 표현한다. */
public record AuctionExtensionResponse(
	Long auctionId,
	OffsetDateTime previousEndAt,
	OffsetDateTime endAt,
	int extensionCount,
	int remainingExtensions
) {
}
