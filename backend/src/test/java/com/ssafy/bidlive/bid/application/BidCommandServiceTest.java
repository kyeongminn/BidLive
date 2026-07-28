package com.ssafy.bidlive.bid.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import com.ssafy.bidlive.bid.domain.BidFailureCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** BID-06 유스케이스가 인증 정보와 서버 시각을 원자 처리에 전달하고 결과를 변환하는지 검증한다. */
@ExtendWith(MockitoExtension.class)
class BidCommandServiceTest {

	private static final OffsetDateTime REQUESTED_AT =
		OffsetDateTime.parse("2026-07-20T21:12:44+09:00");
	private static final UUID IDEMPOTENCY_KEY =
		UUID.fromString("9a61c1e4-7ad4-4e7c-83b5-a63edc00ac20");

	@Mock
	private BidProcessor bidProcessor;

	private BidCommandService service;

	@BeforeEach
	void setUp() {
		Clock clock = Clock.fixed(REQUESTED_AT.toInstant(), ZoneOffset.ofHours(9));
		service = new BidCommandService(bidProcessor, clock);
	}

	@Test
	void createsPrivateBidResultFromAtomicProcessingResult() {
		when(bidProcessor.process(org.mockito.ArgumentMatchers.any(BidCommand.class)))
			.thenReturn(BidProcessingResult.accepted(
				70_000L,
				82_000L,
				12_000L,
				82_000L,
				118_000L,
				REQUESTED_AT,
				13L,
				9L
			));

		BidResult result = service.createBid(100L, 25L, 82_000L, IDEMPOTENCY_KEY);

		ArgumentCaptor<BidCommand> commandCaptor = ArgumentCaptor.forClass(BidCommand.class);
		verify(bidProcessor).process(commandCaptor.capture());
		assertThat(commandCaptor.getValue()).isEqualTo(new BidCommand(
			100L,
			25L,
			82_000L,
			IDEMPOTENCY_KEY.toString(),
			REQUESTED_AT
		));
		assertThat(result.auctionId()).isEqualTo(100L);
		assertThat(result.myBidAmount()).isEqualTo(82_000L);
		assertThat(result.previousBidAmount()).isEqualTo(70_000L);
		assertThat(result.additionalHoldAmount()).isEqualTo(12_000L);
		assertThat(result.totalHeldAmount()).isEqualTo(82_000L);
		assertThat(result.availableBalance()).isEqualTo(118_000L);
		assertThat(result.submittedAt()).isEqualTo(REQUESTED_AT);
	}

	@Test
	void propagatesAtomicRejectionAsBidException() {
		when(bidProcessor.process(org.mockito.ArgumentMatchers.any(BidCommand.class)))
			.thenReturn(BidProcessingResult.rejected(BidFailureCode.AUCTION_NOT_LIVE));

		assertThatThrownBy(() -> service.createBid(100L, 25L, 82_000L, IDEMPOTENCY_KEY))
			.isInstanceOfSatisfying(
				BidRejectedException.class,
				exception -> assertThat(exception.getFailureCode())
					.isEqualTo(BidFailureCode.AUCTION_NOT_LIVE)
			);
	}
}
