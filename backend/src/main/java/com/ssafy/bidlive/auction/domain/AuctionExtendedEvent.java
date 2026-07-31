package com.ssafy.bidlive.auction.domain;

import java.time.Instant;

/** Redis와 PostgreSQL에 최종 연장 상태가 반영되어 구독자에게 알릴 수 있는 사실이다. */
public record AuctionExtendedEvent(
	long auctionId,
	Instant endAt,
	int extensionCount,
	int remainingExtensions
) {

	public AuctionExtendedEvent {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId must be positive");
		}
		if (endAt == null) {
			throw new IllegalArgumentException("endAt must not be null");
		}
		if (extensionCount < 1) {
			throw new IllegalArgumentException(
				"extensionCount must be positive"
			);
		}
		if (remainingExtensions < 0) {
			throw new IllegalArgumentException(
				"remainingExtensions must not be negative"
			);
		}
	}
}
