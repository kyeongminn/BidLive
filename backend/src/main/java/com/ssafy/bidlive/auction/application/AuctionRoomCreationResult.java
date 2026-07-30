package com.ssafy.bidlive.auction.application;

import java.time.OffsetDateTime;

import com.ssafy.bidlive.auction.domain.AuctionRoomStatus;
import com.ssafy.bidlive.auction.domain.AuctionStartType;

public record AuctionRoomCreationResult(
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
}
