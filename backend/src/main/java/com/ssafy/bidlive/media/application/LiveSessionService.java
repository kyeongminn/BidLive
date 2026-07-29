package com.ssafy.bidlive.media.application;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneId;

import com.ssafy.bidlive.media.application.port.out.LiveSessionGateway;
import com.ssafy.bidlive.media.domain.LiveBroadcastRepository;
import com.ssafy.bidlive.media.domain.LiveSessionRole;
import com.ssafy.bidlive.media.domain.LiveSessionToken;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 방 단위 라이브 세션을 확보한 뒤 요청한 권한의 접속 토큰을 발급하는 유스케이스입니다.
 *
 * <p>권한별 진입 메서드를 나눠 둔 이유는 두 API의 검증 규칙이 서로 다르기 때문이며,
 * 아래 TODO의 검증 로직은 각 진입 메서드에만 추가하고 공통 발급 흐름은 그대로 재사용한다.
 */
@Service
public class LiveSessionService {

	/** API 명세의 `createdAt` 예시가 모두 KST 기준이므로 발급 시각도 같은 오프셋으로 맞춘다. */
	private static final ZoneId SERVICE_ZONE = ZoneId.of("Asia/Seoul");

	private final LiveSessionGateway liveSessionGateway;
	private final LiveBroadcastRepository liveBroadcastRepository;
	private final Clock clock;

	@Autowired
	public LiveSessionService(
		LiveSessionGateway liveSessionGateway,
		LiveBroadcastRepository liveBroadcastRepository
	) {
		this(liveSessionGateway, liveBroadcastRepository, Clock.system(SERVICE_ZONE));
	}

	/** 발급 시각을 고정해야 하는 테스트에서만 사용한다. */
	LiveSessionService(
		LiveSessionGateway liveSessionGateway,
		LiveBroadcastRepository liveBroadcastRepository,
		Clock clock
	) {
		this.liveSessionGateway = liveSessionGateway;
		this.liveBroadcastRepository = liveBroadcastRepository;
		this.clock = clock;
	}

	/**
	 * 발급과 함께 방송 개시 사실을 기록해 LIVE-02가 종료 대상과 종료 권한자를 판정할 수 있게 한다.
	 *
	 * <p>TODO(LIVE-01): 인증 사용자가 해당 방의 Seller인지 검증한다. 지금은 개시자를 기록할 뿐이므로
	 * 판매자가 아닌 회원도 토큰을 받을 수 있으며, auction 도메인의 공개 Application 계약이 정리되면
	 * 이 메서드에 권한 검증을 추가한다.
	 */
	@Transactional
	public LiveSessionToken issuePublisherToken(String roomId, Long broadcasterId) {
		if (broadcasterId == null) {
			throw new IllegalArgumentException("broadcasterId must not be null");
		}

		LiveSessionToken sessionToken = issueToken(roomId, LiveSessionRole.PUBLISHER);
		liveBroadcastRepository.startBroadcast(roomId, broadcasterId, sessionToken.createdAt());
		return sessionToken;
	}

	/**
	 * TODO(LIVE-01): 인증된 사용자인지 검증한다.
	 * 공통 인증 컨텍스트가 이 도메인에 연결되면 이 메서드에 사용자 검증을 추가한다.
	 */
	public LiveSessionToken issueSubscriberToken(String roomId) {
		return issueToken(roomId, LiveSessionRole.SUBSCRIBER);
	}

	/**
	 * TODO(LIVE-01): roomId에 해당하는 경매방이 존재하고 방송 가능한 상태인지 확인한다.
	 * 현재는 방 상태를 확인하지 않으므로 존재하지 않는 roomId로도 세션이 만들어진다.
	 */
	private LiveSessionToken issueToken(String roomId, LiveSessionRole role) {
		if (roomId == null || roomId.isBlank()) {
			throw new IllegalArgumentException("roomId must not be blank");
		}

		String sessionId = liveSessionGateway.ensureSession(roomId);
		String token = liveSessionGateway.issueToken(sessionId, role);
		return new LiveSessionToken(roomId, sessionId, token, role, OffsetDateTime.now(clock));
	}
}
