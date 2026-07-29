package com.ssafy.bidlive.auction.domain;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * 목록 페이징 커서다. 상태별 정렬 키와 경매방 ID를 함께 담아, 정렬 값이 같은 방이 여러 개여도
 * 페이지 경계에서 건너뛰거나 중복되지 않게 한다.
 *
 * <p>{@code sortValue}는 정렬 기준 시각의 ISO-8601 표현이며, 값이 없는 방(예약 없는 대기방 등)은
 * PostgreSQL이 그대로 해석하는 {@code infinity}·{@code -infinity} 문자열을 담아 항상 뒤로 밀린다.
 * 상태 필터가 없으면 ID만 쓰므로 {@code null}이다.
 */
public record AuctionRoomListCursor(String sortValue, long auctionId) {

	/** ISO-8601 시각에는 없는 문자여서 구분자로 안전하다. */
	private static final char DELIMITER = '|';

	public AuctionRoomListCursor {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId");
		}
	}

	public String encode() {
		String payload = (sortValue == null ? "" : sortValue) + DELIMITER + auctionId;
		return Base64.getUrlEncoder()
			.withoutPadding()
			.encodeToString(payload.getBytes(StandardCharsets.UTF_8));
	}

	/**
	 * @throws IllegalArgumentException 커서 형식이 어긋날 때. 호출자가 `INVALID_CURSOR`로 변환한다
	 */
	public static AuctionRoomListCursor decode(String encoded) {
		byte[] decoded = Base64.getUrlDecoder().decode(encoded);
		String payload = new String(decoded, StandardCharsets.UTF_8);
		int separator = payload.lastIndexOf(DELIMITER);
		if (separator < 0) {
			throw new IllegalArgumentException("cursor");
		}
		String sortValue = payload.substring(0, separator);
		long auctionId = Long.parseLong(payload.substring(separator + 1));
		return new AuctionRoomListCursor(sortValue.isEmpty() ? null : sortValue, auctionId);
	}
}
