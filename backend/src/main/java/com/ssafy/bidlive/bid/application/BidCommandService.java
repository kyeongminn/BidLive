package com.ssafy.bidlive.bid.application;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/** 인증 회원의 직접 입력 입찰을 원자 처리하고 개인 REST 결과를 구성한다. */
@Service
public class BidCommandService {

	private final BidProcessor bidProcessor;
	private final Clock clock;

	@Autowired
	public BidCommandService(BidProcessor bidProcessor) {
		this(bidProcessor, Clock.systemDefaultZone());
	}

	BidCommandService(BidProcessor bidProcessor, Clock clock) {
		this.bidProcessor = bidProcessor;
		this.clock = clock;
	}

	public BidResult createBid(
		Long auctionId,
		Long memberId,
		Long amount,
		UUID idempotencyKey
	) {
		if (idempotencyKey == null) {
			throw new IllegalArgumentException("idempotencyKey must not be null");
		}

		BidProcessingResult processingResult = bidProcessor.process(new BidCommand(
			auctionId,
			memberId,
			amount,
			idempotencyKey.toString(),
			OffsetDateTime.now(clock)
		));
		if (!processingResult.accepted()) {
			throw new BidRejectedException(processingResult.failureCode());
		}

		return new BidResult(
			auctionId,
			processingResult.currentBidAmount(),
			processingResult.previousBidAmount(),
			processingResult.additionalHoldAmount(),
			processingResult.totalHeldAmount(),
			processingResult.availableBalance(),
			processingResult.submittedAt()
		);
	}
}
