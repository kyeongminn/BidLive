package com.ssafy.bidlive.auction.domain;

import java.time.Instant;

/**
 * DEAL-09 강제 종료가 확정된 사실이다.
 *
 * <p>이벤트 명세(`docs/api/auction/events/auction-canceled.md`)의 「발생 시점」이
 * <b>상태 반영과 포인트 환급 완료 후</b>라서, 구독자는 커밋된 뒤에만 받아야 한다 —
 * 발행은 {@code AFTER_COMMIT} 리스너가 맡는다.
 */
public record AuctionCanceledEvent(
	long auctionId,
	String reason,
	Instant endedAt
) {

	public AuctionCanceledEvent {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId must be positive");
		}
		if (reason == null || reason.isBlank()) {
			throw new IllegalArgumentException("reason must not be blank");
		}
		if (endedAt == null) {
			throw new IllegalArgumentException("endedAt must not be null");
		}
	}
}
