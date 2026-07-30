package com.ssafy.bidlive.media.application.port.out;

import java.time.Instant;

/** 경매별 활성 STOMP 세션의 마지막 활동 시각을 저장하고 제거하는 계약입니다. */
public interface ViewerSessionStore {

	void record(long auctionId, String stompSessionId, Instant lastSeenAt);

	void remove(long auctionId, String stompSessionId);

	long count(long auctionId);
}
