package com.ssafy.bidlive.media.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import com.ssafy.bidlive.media.application.port.out.LiveSessionGateway;
import com.ssafy.bidlive.media.domain.LiveBroadcast;
import com.ssafy.bidlive.media.domain.LiveBroadcastRepository;
import com.ssafy.bidlive.media.domain.LiveSessionRole;
import com.ssafy.bidlive.media.domain.LiveSessionToken;
import org.junit.jupiter.api.Test;

/**
 * 방 식별자로 세션을 먼저 확보한 뒤 요청 권한에 맞는 토큰과 발급 시각을 채우고,
 * 송출 토큰 발급이 방송 개시 사실까지 기록하는지 검증합니다.
 */
class LiveSessionServiceTest {

	private static final Long BROADCASTER_ID = 25L;
	private static final Clock FIXED_CLOCK =
		Clock.fixed(Instant.parse("2026-07-20T12:05:00Z"), ZoneId.of("Asia/Seoul"));

	private final RecordingLiveSessionGateway gateway = new RecordingLiveSessionGateway();
	private final RecordingLiveBroadcastRepository liveBroadcastRepository =
		new RecordingLiveBroadcastRepository();
	private final LiveSessionService liveSessionService =
		new LiveSessionService(gateway, liveBroadcastRepository, FIXED_CLOCK);

	@Test
	void issuesPublisherTokenForSessionDerivedFromRoomId() {
		LiveSessionToken sessionToken =
			liveSessionService.issuePublisherToken("room-123", BROADCASTER_ID);

		assertThat(sessionToken.roomId()).isEqualTo("room-123");
		assertThat(sessionToken.sessionId()).isEqualTo("room-123");
		assertThat(sessionToken.token()).isEqualTo("token-PUBLISHER");
		assertThat(sessionToken.role()).isEqualTo(LiveSessionRole.PUBLISHER);
		assertThat(sessionToken.createdAt())
			.isEqualTo(OffsetDateTime.parse("2026-07-20T21:05:00+09:00"));
		assertThat(gateway.calls)
			.containsExactly("ensureSession:room-123", "issueToken:room-123:PUBLISHER");
	}

	/** LIVE-02가 종료 대상과 종료 권한자를 찾을 수 있게 발급 시각이 방송 시작 시각으로 남는다. */
	@Test
	void recordsBroadcastStartWhenPublisherTokenIsIssued() {
		liveSessionService.issuePublisherToken("room-123", BROADCASTER_ID);

		assertThat(liveBroadcastRepository.calls)
			.containsExactly("startBroadcast:room-123:25:2026-07-20T21:05+09:00");
	}

	@Test
	void issuesSubscriberTokenForSameSessionAsPublisher() {
		LiveSessionToken sessionToken = liveSessionService.issueSubscriberToken("room-123");

		assertThat(sessionToken.sessionId()).isEqualTo("room-123");
		assertThat(sessionToken.token()).isEqualTo("token-SUBSCRIBER");
		assertThat(sessionToken.role()).isEqualTo(LiveSessionRole.SUBSCRIBER);
		assertThat(liveBroadcastRepository.calls).isEmpty();
	}

	@Test
	void stampsCreatedAtInServiceZoneWhenUsingSystemClock() {
		LiveSessionToken sessionToken =
			new LiveSessionService(gateway, liveBroadcastRepository)
				.issuePublisherToken("room-123", BROADCASTER_ID);

		assertThat(sessionToken.createdAt().getOffset())
			.isEqualTo(ZoneId.of("Asia/Seoul").getRules().getOffset(Instant.now()));
	}

	@Test
	void rejectsBlankRoomIdBeforeCallingMediaServer() {
		assertThatThrownBy(() -> liveSessionService.issuePublisherToken(" ", BROADCASTER_ID))
			.isInstanceOf(IllegalArgumentException.class);

		assertThat(gateway.calls).isEmpty();
		assertThat(liveBroadcastRepository.calls).isEmpty();
	}

	@Test
	void rejectsMissingBroadcasterBeforeCallingMediaServer() {
		assertThatThrownBy(() -> liveSessionService.issuePublisherToken("room-123", null))
			.isInstanceOf(IllegalArgumentException.class);

		assertThat(gateway.calls).isEmpty();
		assertThat(liveBroadcastRepository.calls).isEmpty();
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

		@Override
		public void closeSession(String sessionId) {
			calls.add("closeSession:" + sessionId);
		}
	}

	private static final class RecordingLiveBroadcastRepository implements LiveBroadcastRepository {

		private final List<String> calls = new ArrayList<>();

		@Override
		public Optional<LiveBroadcast> findByRoomId(String roomId) {
			calls.add("findByRoomId:" + roomId);
			return Optional.empty();
		}

		@Override
		public void startBroadcast(String roomId, Long broadcasterId, OffsetDateTime startedAt) {
			calls.add("startBroadcast:" + roomId + ":" + broadcasterId + ":" + startedAt);
		}

		@Override
		public boolean endBroadcast(String roomId, OffsetDateTime endedAt) {
			calls.add("endBroadcast:" + roomId + ":" + endedAt);
			return true;
		}
	}
}
