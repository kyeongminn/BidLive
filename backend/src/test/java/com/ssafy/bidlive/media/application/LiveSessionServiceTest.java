package com.ssafy.bidlive.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import com.ssafy.bidlive.media.application.port.out.LiveSessionGateway;
import com.ssafy.bidlive.media.domain.LiveSessionRole;
import com.ssafy.bidlive.media.domain.LiveSessionToken;
import org.junit.jupiter.api.Test;

/** 방 식별자로 세션을 먼저 확보한 뒤 요청 권한에 맞는 토큰과 발급 시각을 채우는지 검증합니다. */
class LiveSessionServiceTest {

	private static final Clock FIXED_CLOCK =
		Clock.fixed(Instant.parse("2026-07-20T12:05:00Z"), ZoneId.of("Asia/Seoul"));

	private final RecordingLiveSessionGateway gateway = new RecordingLiveSessionGateway();
	private final LiveSessionService liveSessionService =
		new LiveSessionService(gateway, FIXED_CLOCK);

	@Test
	void issuesPublisherTokenForSessionDerivedFromRoomId() {
		LiveSessionToken sessionToken = liveSessionService.issuePublisherToken("room-123");

		assertThat(sessionToken.roomId()).isEqualTo("room-123");
		assertThat(sessionToken.sessionId()).isEqualTo("room-123");
		assertThat(sessionToken.token()).isEqualTo("token-PUBLISHER");
		assertThat(sessionToken.role()).isEqualTo(LiveSessionRole.PUBLISHER);
		assertThat(sessionToken.createdAt())
			.isEqualTo(OffsetDateTime.parse("2026-07-20T21:05:00+09:00"));
		assertThat(gateway.calls)
			.containsExactly("ensureSession:room-123", "issueToken:room-123:PUBLISHER");
	}

	@Test
	void issuesSubscriberTokenForSameSessionAsPublisher() {
		LiveSessionToken sessionToken = liveSessionService.issueSubscriberToken("room-123");

		assertThat(sessionToken.sessionId()).isEqualTo("room-123");
		assertThat(sessionToken.token()).isEqualTo("token-SUBSCRIBER");
		assertThat(sessionToken.role()).isEqualTo(LiveSessionRole.SUBSCRIBER);
	}

	@Test
	void stampsCreatedAtInServiceZoneWhenUsingSystemClock() {
		LiveSessionToken sessionToken =
			new LiveSessionService(gateway).issuePublisherToken("room-123");

		assertThat(sessionToken.createdAt().getOffset())
			.isEqualTo(ZoneId.of("Asia/Seoul").getRules().getOffset(Instant.now()));
	}

	@Test
	void rejectsBlankRoomIdBeforeCallingMediaServer() {
		assertThatThrownBy(() -> liveSessionService.issuePublisherToken(" "))
			.isInstanceOf(IllegalArgumentException.class);

		assertThat(gateway.calls).isEmpty();
	}

	private static final class RecordingLiveSessionGateway implements LiveSessionGateway {

		private final List<String> calls = new ArrayList<>();

		@Override
		public String ensureSession(String roomId) {
			calls.add("ensureSession:" + roomId);
			return roomId;
		}

		@Override
		public String issueToken(String sessionId, LiveSessionRole role) {
			calls.add("issueToken:" + sessionId + ":" + role);
			return "token-" + role;
		}
	}
}
