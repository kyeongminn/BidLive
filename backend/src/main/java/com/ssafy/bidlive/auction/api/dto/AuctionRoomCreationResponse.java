package com.ssafy.bidlive.auction.api.dto;

import java.time.OffsetDateTime;

import com.ssafy.bidlive.auction.application.AuctionRoomCreationResult;
import com.ssafy.bidlive.auction.domain.AuctionRoomStatus;
import com.ssafy.bidlive.auction.domain.AuctionStartType;

public record AuctionRoomCreationResponse(
	Long auctionId,
	Long productId,
	Long sellerId,
	AuctionRoomStatus status,
	long reservePrice,
	int durationMinutes,
	AuctionStartType startType,
	OffsetDateTime scheduledAt,
	OffsetDateTime createdAt
) {

	public static AuctionRoomCreationResponse from(
		AuctionRoomCreationResult result
	) {
		return new AuctionRoomCreationResponse(
			result.auctionId(),
			result.productId(),
			result.sellerId(),
			result.status(),
			result.reservePrice(),
			result.durationMinutes(),
			result.startType(),
			result.scheduledAt(),
			result.createdAt()
		);
	}
}
