package com.ssafy.bidlive.media.application;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import com.ssafy.bidlive.media.application.port.out.ViewerCountPublisher;
import com.ssafy.bidlive.media.application.port.out.ViewerSessionStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** TTL 정리 결과가 변경된 경우에만 활성 세션 수가 발행되는지 검증합니다. */
class ViewerCountServiceTest {

	private static final Instant NOW = Instant.parse("2026-07-30T01:00:00Z");
	private static final Duration VIEWER_TTL = Duration.ofSeconds(30);

	private ViewerSessionStore sessionStore;
	private ViewerCountPublisher publisher;
	private ViewerCountService service;

	@BeforeEach
	void setUp() {
		sessionStore = mock(ViewerSessionStore.class);
		publisher = mock(ViewerCountPublisher.class);
		service = new ViewerCountService(
			sessionStore,
			publisher,
			VIEWER_TTL,
			Clock.fixed(NOW, ZoneOffset.UTC)
		);
	}

	@Test
	void publishesInitialCountAfterRemovingExpiredSessions() {
		when(sessionStore.removeExpiredAndCount(42L, NOW.minus(VIEWER_TTL)))
			.thenReturn(3L);

		service.refresh(42L);

		verify(publisher).publish(new ViewerCountUpdate(
			42L,
			3L,
			OffsetDateTime.parse("2026-07-30T01:00:00Z")
		));
	}

	@Test
	void skipsDuplicateCount() {
		when(sessionStore.removeExpiredAndCount(42L, NOW.minus(VIEWER_TTL)))
			.thenReturn(3L);

		service.refresh(42L);
		service.refresh(42L);

		verify(sessionStore, times(2)).removeExpiredAndCount(
			42L,
			NOW.minus(VIEWER_TTL)
		);
		verify(publisher).publish(any(ViewerCountUpdate.class));
	}

	@Test
	void publishesAgainWhenCountChanges() {
		when(sessionStore.removeExpiredAndCount(42L, NOW.minus(VIEWER_TTL)))
			.thenReturn(3L, 2L);

		service.refresh(42L);
		service.refresh(42L);

		verify(publisher).publish(new ViewerCountUpdate(
			42L,
			3L,
			OffsetDateTime.parse("2026-07-30T01:00:00Z")
		));
		verify(publisher).publish(new ViewerCountUpdate(
			42L,
			2L,
			OffsetDateTime.parse("2026-07-30T01:00:00Z")
		));
	}

	@Test
	void retriesAfterRedisFailureWithoutPublishingZero() {
		when(sessionStore.removeExpiredAndCount(42L, NOW.minus(VIEWER_TTL)))
			.thenThrow(new IllegalStateException("redis unavailable"))
			.thenReturn(4L);

		assertThatCode(() -> service.refresh(42L)).doesNotThrowAnyException();
		verify(publisher, never()).publish(any(ViewerCountUpdate.class));

		service.refresh(42L);

		verify(publisher).publish(new ViewerCountUpdate(
			42L,
			4L,
			OffsetDateTime.parse("2026-07-30T01:00:00Z")
		));
	}

	@Test
	void retriesSameCountWhenPreviousPublishFailed() {
		ViewerCountUpdate update = new ViewerCountUpdate(
			42L,
			3L,
			OffsetDateTime.parse("2026-07-30T01:00:00Z")
		);
		when(sessionStore.removeExpiredAndCount(42L, NOW.minus(VIEWER_TTL)))
			.thenReturn(3L);
		doThrow(new IllegalStateException("broker unavailable"))
			.doNothing()
			.when(publisher)
			.publish(update);

		assertThatCode(() -> service.refresh(42L)).doesNotThrowAnyException();
		service.refresh(42L);

		verify(publisher, times(2)).publish(update);
	}

	@Test
	void rejectsNonPositiveViewerTtl() {
		assertThatThrownBy(() -> new ViewerCountService(
			sessionStore,
			publisher,
			Duration.ZERO
		))
			.isInstanceOf(IllegalArgumentException.class)
			.hasMessage("viewerTtl은 0보다 커야 합니다.");
	}
}
