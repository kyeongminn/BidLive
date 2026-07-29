package com.ssafy.bidlive.common.websocket.subscription;

import java.security.Principal;

import com.ssafy.bidlive.auction.application.AuctionOwnershipReader;
import com.ssafy.bidlive.common.security.SecurityPrincipal;
import org.springframework.stereotype.Service;

/** 세션 Principal과 Destination을 기준으로 STOMP 구독 권한을 판정합니다. */
@Service
public class StompSubscriptionAuthorizationService {

	private final StompSubscriptionDestinationResolver destinationResolver;
	private final AuctionOwnershipReader auctionOwnershipReader;

	public StompSubscriptionAuthorizationService(
		StompSubscriptionDestinationResolver destinationResolver,
		AuctionOwnershipReader auctionOwnershipReader
	) {
		this.destinationResolver = destinationResolver;
		this.auctionOwnershipReader = auctionOwnershipReader;
	}

	public boolean canSubscribe(
		Principal principal,
		String destination
	) {
		if (!(principal instanceof SecurityPrincipal securityPrincipal)) {
			return false;
		}

		StompSubscriptionDestination resolved = destinationResolver.resolve(
			destination
		);
		return switch (resolved.type()) {
			case AUCTION_PUBLIC, USER_QUEUE -> true;
			case AUCTION_QUESTIONS -> auctionOwnershipReader.isSeller(
				resolved.auctionId(),
				securityPrincipal.memberId()
			);
			case UNKNOWN -> false;
		};
	}
}
