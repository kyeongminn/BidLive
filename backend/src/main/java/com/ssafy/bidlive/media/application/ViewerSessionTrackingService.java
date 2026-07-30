package com.ssafy.bidlive.media.application;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

import com.ssafy.bidlive.media.application.port.out.ViewerSessionStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/** STOMP 세션별 경매 구독 관계를 추적하고 Redis 활동 시각을 갱신합니다. */
@Service
public class ViewerSessionTrackingService {

	private static final Logger log = LoggerFactory.getLogger(
		ViewerSessionTrackingService.class
	);

	private final ViewerSessionStore sessionStore;
	private final Clock clock;
	private final ConcurrentMap<String, SessionSubscriptions> sessions =
		new ConcurrentHashMap<>();

	@Autowired
	public ViewerSessionTrackingService(ViewerSessionStore sessionStore) {
		this(sessionStore, Clock.systemUTC());
	}

	ViewerSessionTrackingService(
		ViewerSessionStore sessionStore,
		Clock clock
	) {
		this.sessionStore = Objects.requireNonNull(sessionStore, "sessionStore");
		this.clock = Objects.requireNonNull(clock, "clock");
	}

	public void subscribe(
		String stompSessionId,
		String subscriptionId,
		long auctionId
	) {
		requireText(stompSessionId, "stompSessionId");
		requireText(subscriptionId, "subscriptionId");
		requirePositive(auctionId);

		sessions.compute(stompSessionId, (ignored, existing) -> {
			SessionSubscriptions subscriptions = existing == null
				? new SessionSubscriptions()
				: existing;
			Long previousAuctionId = subscriptions.put(
				subscriptionId,
				auctionId
			);
			if (previousAuctionId != null
				&& previousAuctionId != auctionId
				&& !subscriptions.contains(previousAuctionId)) {
				safeRemove(previousAuctionId, stompSessionId);
			}
			safeRecord(auctionId, stompSessionId, clock.instant());
			return subscriptions;
		});
	}

	public void touch(String stompSessionId) {
		requireText(stompSessionId, "stompSessionId");

		sessions.computeIfPresent(stompSessionId, (ignored, subscriptions) -> {
			Instant lastSeenAt = clock.instant();
			for (Long auctionId : subscriptions.auctionIds()) {
				safeRecord(auctionId, stompSessionId, lastSeenAt);
			}
			return subscriptions;
		});
	}

	public void unsubscribe(
		String stompSessionId,
		String subscriptionId
	) {
		requireText(stompSessionId, "stompSessionId");
		requireText(subscriptionId, "subscriptionId");

		sessions.computeIfPresent(stompSessionId, (ignored, subscriptions) -> {
			Long removedAuctionId = subscriptions.remove(subscriptionId);
			if (removedAuctionId != null
				&& !subscriptions.contains(removedAuctionId)) {
				safeRemove(removedAuctionId, stompSessionId);
			}
			return subscriptions.isEmpty() ? null : subscriptions;
		});
	}

	public void disconnect(String stompSessionId) {
		requireText(stompSessionId, "stompSessionId");

		sessions.computeIfPresent(stompSessionId, (ignored, subscriptions) -> {
			for (Long auctionId : subscriptions.auctionIds()) {
				safeRemove(auctionId, stompSessionId);
			}
			return null;
		});
	}

	private void safeRecord(
		long auctionId,
		String stompSessionId,
		Instant lastSeenAt
	) {
		try {
			sessionStore.record(auctionId, stompSessionId, lastSeenAt);
		} catch (RuntimeException exception) {
			log.warn(
				"Viewer session Redis operation failed: operation=record, failureType={}",
				exception.getClass().getSimpleName()
			);
		}
	}

	private void safeRemove(long auctionId, String stompSessionId) {
		try {
			sessionStore.remove(auctionId, stompSessionId);
		} catch (RuntimeException exception) {
			log.warn(
				"Viewer session Redis operation failed: operation=remove, failureType={}",
				exception.getClass().getSimpleName()
			);
		}
	}

	private static void requireText(String value, String name) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException(name + "는 비어 있을 수 없습니다.");
		}
	}

	private static void requirePositive(long auctionId) {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId는 양수여야 합니다.");
		}
	}

	private static final class SessionSubscriptions {

		private final Map<String, Long> auctionIdsBySubscription =
			new HashMap<>();

		Long put(String subscriptionId, long auctionId) {
			return auctionIdsBySubscription.put(subscriptionId, auctionId);
		}

		Long remove(String subscriptionId) {
			return auctionIdsBySubscription.remove(subscriptionId);
		}

		boolean contains(long auctionId) {
			return auctionIdsBySubscription.containsValue(auctionId);
		}

		Set<Long> auctionIds() {
			return new HashSet<>(auctionIdsBySubscription.values());
		}

		boolean isEmpty() {
			return auctionIdsBySubscription.isEmpty();
		}
	}
}
