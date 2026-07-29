package com.ssafy.bidlive.auction.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** 커서가 정렬 키와 ID를 잃지 않고 왕복하는지, 깨진 값을 거부하는지 검증한다. */
class AuctionRoomListCursorTest {

	@Test
	void roundTripsSortValueAndAuctionId() {
		AuctionRoomListCursor cursor = new AuctionRoomListCursor("2026-07-21T11:15:00Z", 100L);

		AuctionRoomListCursor decoded = AuctionRoomListCursor.decode(cursor.encode());

		assertThat(decoded).isEqualTo(cursor);
	}

	@Test
	void roundTripsNullSortValueForIdOnlyPaging() {
		AuctionRoomListCursor cursor = new AuctionRoomListCursor(null, 42L);

		assertThat(AuctionRoomListCursor.decode(cursor.encode())).isEqualTo(cursor);
	}

	@Test
	void roundTripsInfinitySentinelUsedByRoomsWithoutSortTime() {
		AuctionRoomListCursor cursor = new AuctionRoomListCursor("infinity", 7L);

		assertThat(AuctionRoomListCursor.decode(cursor.encode())).isEqualTo(cursor);
	}

	@Test
	void rejectsValueThatIsNotBase64() {
		assertThatThrownBy(() -> AuctionRoomListCursor.decode("not*base64*"))
			.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rejectsPayloadWithoutDelimiter() {
		String encoded = java.util.Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString("100".getBytes(java.nio.charset.StandardCharsets.UTF_8));

		assertThatThrownBy(() -> AuctionRoomListCursor.decode(encoded))
			.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rejectsNonNumericAuctionId() {
		String encoded = java.util.Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString("infinity|abc".getBytes(java.nio.charset.StandardCharsets.UTF_8));

		assertThatThrownBy(() -> AuctionRoomListCursor.decode(encoded))
			.isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rejectsNonPositiveAuctionId() {
		assertThatThrownBy(() -> new AuctionRoomListCursor("infinity", 0L))
			.isInstanceOf(IllegalArgumentException.class);
	}
}
