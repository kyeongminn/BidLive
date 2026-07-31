package com.ssafy.bidlive.auction.infrastructure;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Objects;

import com.ssafy.bidlive.auction.domain.AuctionExtendedEvent;
import com.ssafy.bidlive.common.event.WsEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 커밋된 BID-03 연장 결과와 서버 시각을 경매방 구독자에게 순서대로 발행한다. */
@Component
public class StompAuctionExtendedEventPublisher {

	static final String DESTINATION_PATTERN = "/topic/auctions/%d";
	static final String AUCTION_EXTENDED_EVENT_TYPE = "AUCTION_EXTENDED";
	static final String TIME_SYNC_EVENT_TYPE = "TIME_SYNC";

	private static final ZoneId KOREA_ZONE = ZoneId.of("Asia/Seoul");

	private final SimpMessagingTemplate messagingTemplate;
	private final Clock clock;

	@Autowired
	public StompAuctionExtendedEventPublisher(
		SimpMessagingTemplate messagingTemplate
	) {
		this(messagingTemplate, Clock.systemUTC());
	}

	StompAuctionExtendedEventPublisher(
		SimpMessagingTemplate messagingTemplate,
		Clock clock
	) {
		this.messagingTemplate = Objects.requireNonNull(
			messagingTemplate,
			"messagingTemplate"
		);
		this.clock = Objects.requireNonNull(clock, "clock");
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onAuctionExtended(AuctionExtendedEvent event) {
		String destination = DESTINATION_PATTERN.formatted(
			event.auctionId()
		);
		OffsetDateTime endAt = atKorea(event.endAt());
		messagingTemplate.convertAndSend(
			destination,
			new WsEvent<>(
				AUCTION_EXTENDED_EVENT_TYPE,
				new AuctionExtendedData(
					endAt,
					event.extensionCount(),
					event.remainingExtensions()
				)
			)
		);
		messagingTemplate.convertAndSend(
			destination,
			new WsEvent<>(
				TIME_SYNC_EVENT_TYPE,
				new TimeSyncData(atKorea(clock.instant()), endAt)
			)
		);
	}

	private static OffsetDateTime atKorea(Instant instant) {
		return instant.atZone(KOREA_ZONE).toOffsetDateTime();
	}

	record AuctionExtendedData(
		OffsetDateTime endAt,
		int extensionCount,
		int remainingExtensions
	) {
	}

	record TimeSyncData(
		OffsetDateTime serverTime,
		OffsetDateTime endAt
	) {
	}
}
