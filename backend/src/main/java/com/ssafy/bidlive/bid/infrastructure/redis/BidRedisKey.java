package com.ssafy.bidlive.bid.infrastructure.redis;

import java.util.List;

/** 경매 상태와 회원 전역 지갑 Key를 한 해시 슬롯에 배치한다. */
final class BidRedisKey {

	private static final String AUCTION_PREFIX = "bid:{bid}:auction:%d:";
	private static final String WALLET_PREFIX = "bid:{bid}:wallet:";

	private BidRedisKey() {
	}

	static List<String> processingKeys(long auctionId) {
		String auctionPrefix = AUCTION_PREFIX.formatted(auctionId);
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
}
