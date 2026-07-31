package com.ssafy.bidlive.auction.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.mock;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import com.ssafy.bidlive.auction.domain.AuctionExtendedEvent;
import com.ssafy.bidlive.common.event.WsEvent;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.messaging.simp.SimpMessagingTemplate;

/** BID-03 성공 뒤 연장 결과와 시간 동기화 이벤트가 계약 순서로 발행되는지 검증한다. */
class StompAuctionExtendedEventPublisherTest {

	private static final Instant END_AT =
		Instant.parse("2026-07-20T12:25:00Z");
	private static final Instant SERVER_TIME =
		Instant.parse("2026-07-20T12:20:03Z");

	@Test
	void sendsAuctionExtendedThenTimeSyncToRoomTopic() {
		SimpMessagingTemplate messagingTemplate = mock(
			SimpMessagingTemplate.class
		);
		StompAuctionExtendedEventPublisher publisher =
			new StompAuctionExtendedEventPublisher(
				messagingTemplate,
				Clock.fixed(SERVER_TIME, ZoneOffset.UTC)
			);

		publisher.onAuctionExtended(new AuctionExtendedEvent(
			100L,
			END_AT,
			2,
			1
		));

		ArgumentCaptor<Object> payload =
			ArgumentCaptor.forClass(Object.class);
		verify(messagingTemplate, times(2)).convertAndSend(
			eq("/topic/auctions/100"),
			payload.capture()
		);

		@SuppressWarnings("unchecked")
		WsEvent<StompAuctionExtendedEventPublisher.AuctionExtendedData>
			extendedEvent = (WsEvent<
				StompAuctionExtendedEventPublisher.AuctionExtendedData
			>) payload.getAllValues().get(0);
		assertThat(extendedEvent.type()).isEqualTo("AUCTION_EXTENDED");
		assertThat(extendedEvent.data().endAt()).isEqualTo(
			OffsetDateTime.parse("2026-07-20T21:25:00+09:00")
		);
		assertThat(extendedEvent.data().extensionCount()).isEqualTo(2);
		assertThat(extendedEvent.data().remainingExtensions()).isEqualTo(1);

		@SuppressWarnings("unchecked")
		WsEvent<StompAuctionExtendedEventPublisher.TimeSyncData>
			timeSyncEvent = (WsEvent<
				StompAuctionExtendedEventPublisher.TimeSyncData
			>) payload.getAllValues().get(1);
		assertThat(timeSyncEvent.type()).isEqualTo("TIME_SYNC");
		assertThat(timeSyncEvent.data().serverTime()).isEqualTo(
			OffsetDateTime.parse("2026-07-20T21:20:03+09:00")
		);
		assertThat(timeSyncEvent.data().endAt()).isEqualTo(
			OffsetDateTime.parse("2026-07-20T21:25:00+09:00")
		);
	}

	@Test
	void keepsPayloadFieldsLimitedToEachEventContract() {
		assertThat(StompAuctionExtendedEventPublisher.AuctionExtendedData.class
			.getRecordComponents())
			.extracting(java.lang.reflect.RecordComponent::getName)
			.containsExactly(
				"endAt",
				"extensionCount",
				"remainingExtensions"
			);
		assertThat(StompAuctionExtendedEventPublisher.TimeSyncData.class
			.getRecordComponents())
			.extracting(java.lang.reflect.RecordComponent::getName)
			.containsExactly("serverTime", "endAt");
	}
}
