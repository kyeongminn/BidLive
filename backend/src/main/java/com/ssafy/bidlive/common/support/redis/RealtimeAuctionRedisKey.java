package com.ssafy.bidlive.common.support.redis;

import java.util.List;
import java.util.UUID;

/** 입찰과 예측이 함께 사용하는 실시간 경매 Redis Key 구성을 한곳에서 제공한다. */
public final class RealtimeAuctionRedisKey {

	private static final String AUCTION_PREFIX = "bid:{bid}:auction:%d:";
	private static final String PREDICTION_REQUEST_PREFIX =
		"bid:{bid}:prediction:processed-request:";
	private static final String BETTING_WALLET_PREFIX =
		"bid:{bid}:wallet:betting-";
	private static final String WALLET_PREFIX = "bid:{bid}:wallet:";

	private RealtimeAuctionRedisKey() {
	}

	public static List<String> bidProcessingKeys(long auctionId) {
		String auctionPrefix = auctionPrefix(auctionId);
		return List.of(
			auctionPrefix + "state",
			auctionPrefix + "member-bids",
			auctionPrefix + "submitted-at",
			auctionPrefix + "participation",
			WALLET_PREFIX + "available-balances",
			WALLET_PREFIX + "held-balances",
			auctionPrefix + "processed-requests"
		);
	}

	public static List<String> predictionParticipationKeys(
		long auctionId,
		UUID clientRequestId
	) {
		if (clientRequestId == null) {
			throw new IllegalArgumentException(
				"clientRequestId must not be null"
			);
		}
		String auctionPrefix = auctionPrefix(auctionId);
		return List.of(
			auctionPrefix + "state",
			auctionPrefix + "participation",
			PREDICTION_REQUEST_PREFIX + clientRequestId,
			BETTING_WALLET_PREFIX + "available-balances"
		);
	}

	private static String auctionPrefix(long auctionId) {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId must be positive");
		}
		return AUCTION_PREFIX.formatted(auctionId);
	}
}
