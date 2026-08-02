package com.ssafy.bidlive.auction.infrastructure;

import static com.ssafy.bidlive.auction.infrastructure.AuctionSettlementDeadlineSchedulingConfiguration.DEADLINE_EXECUTOR_BEAN;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import com.ssafy.bidlive.auction.application.AuctionSettlementService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;

/** 경매별 최신 마감 시각에 비크리 정산을 한 번 실행하도록 예약한다. */
@Component
public class AuctionSettlementDeadlineScheduler {

	private static final Logger log = LoggerFactory.getLogger(
		AuctionSettlementDeadlineScheduler.class
	);

	private final ScheduledExecutorService executor;
	private final AuctionSettlementService settlementService;
	private final Clock clock;
	private final ConcurrentMap<Long, ScheduledDeadline> deadlines =
		new ConcurrentHashMap<>();

	@Autowired
	public AuctionSettlementDeadlineScheduler(
		@Qualifier(DEADLINE_EXECUTOR_BEAN) ScheduledExecutorService executor,
		AuctionSettlementService settlementService
	) {
		this(executor, settlementService, Clock.systemUTC());
	}

	AuctionSettlementDeadlineScheduler(
		ScheduledExecutorService executor,
		AuctionSettlementService settlementService,
		Clock clock
	) {
		this.executor = Objects.requireNonNull(executor, "executor");
		this.settlementService = Objects.requireNonNull(
			settlementService,
			"settlementService"
		);
		this.clock = Objects.requireNonNull(clock, "clock");
	}

	/** 현재 예약보다 늦은 마감 시각만 받아 기존 작업을 취소하고 교체한다. */
	public boolean schedule(long auctionId, Instant endAt) {
		if (auctionId <= 0) {
			throw new IllegalArgumentException("auctionId must be positive");
		}
		Objects.requireNonNull(endAt, "endAt");

		ScheduledDeadline replacement = new ScheduledDeadline(endAt);
		AtomicBoolean accepted = new AtomicBoolean(false);
		deadlines.compute(auctionId, (id, current) -> {
			if (current != null && !endAt.isAfter(current.endAt())) {
				return current;
			}
			if (current != null) {
				current.cancel();
			}
			accepted.set(true);
			return replacement;
		});
		if (!accepted.get()) {
			return false;
		}

		try {
			long delayMillis = Math.max(
				0L,
				Duration.between(clock.instant(), endAt).toMillis()
			);
			ScheduledFuture<?> future = executor.schedule(
				() -> execute(auctionId, replacement),
				delayMillis,
				TimeUnit.MILLISECONDS
			);
			replacement.attach(future);
			return true;
		} catch (RuntimeException exception) {
			deadlines.remove(auctionId, replacement);
			replacement.cancel();
			throw exception;
		}
	}

	private void execute(long auctionId, ScheduledDeadline deadline) {
		if (!deadlines.remove(auctionId, deadline)) {
			return;
		}
		try {
			settlementService.settle(auctionId);
		} catch (RuntimeException exception) {
			log.error(
				"Scheduled auction settlement failed: auctionId={}, failureType={}",
				auctionId,
				exception.getClass().getSimpleName(),
				exception
			);
			throw exception;
		}
	}

	private static final class ScheduledDeadline {

		private final Instant endAt;
		private ScheduledFuture<?> future;
		private boolean cancelled;

		private ScheduledDeadline(Instant endAt) {
			this.endAt = endAt;
		}

		private Instant endAt() {
			return endAt;
		}

		private synchronized void attach(ScheduledFuture<?> scheduledFuture) {
			future = Objects.requireNonNull(
				scheduledFuture,
				"scheduledFuture"
			);
			if (cancelled) {
				future.cancel(false);
			}
		}

		private synchronized void cancel() {
			cancelled = true;
			if (future != null) {
				future.cancel(false);
			}
		}
	}
}
