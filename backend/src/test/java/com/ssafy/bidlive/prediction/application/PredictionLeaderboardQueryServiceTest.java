package com.ssafy.bidlive.prediction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** 상위 10명 캐시 fallback과 본인 순위 DB 단건 조회의 결합을 검증한다. */
@ExtendWith(MockitoExtension.class)
class PredictionLeaderboardQueryServiceTest {

	private static final LocalDate RANKING_DATE =
		LocalDate.parse("2026-07-22");
	private static final OffsetDateTime CALCULATED_AT =
		OffsetDateTime.parse("2026-07-23T00:05:03+09:00");

	@Mock
	private PredictionLeaderboardTop10Cache cache;

	@Mock
	private PredictionLeaderboardQueryPersistence persistence;

	private PredictionLeaderboardQueryService service;

	@BeforeEach
	void setUp() {
		service = new PredictionLeaderboardQueryService(cache, persistence);
	}

	@Test
	void usesCachedTop10ButAlwaysLoadsMyRankFromDatabase() {
		PredictionLeaderboardTop10Snapshot top10 = snapshot();
		PredictionLeaderboardEntry myRank = entry(18L, 25L);
		when(cache.find(RANKING_DATE, CALCULATED_AT))
			.thenReturn(Optional.of(top10));
		when(persistence.findMyRank(RANKING_DATE, CALCULATED_AT, 25L))
			.thenReturn(Optional.of(myRank));

		PredictionLeaderboardQueryResult result = service.queryTop10(
			RANKING_DATE,
			CALCULATED_AT,
			25L
		);

		assertThat(result.items()).isEqualTo(top10.items());
		assertThat(result.myRank()).isEqualTo(myRank);
		verify(persistence, never()).findTop10(RANKING_DATE, CALCULATED_AT);
		verify(cache, never()).save(top10);
	}

	@Test
	void reloadsAndCachesTop10OnCacheMiss() {
		PredictionLeaderboardTop10Snapshot top10 = snapshot();
		when(cache.find(RANKING_DATE, CALCULATED_AT))
			.thenReturn(Optional.empty());
		when(persistence.findTop10(RANKING_DATE, CALCULATED_AT))
			.thenReturn(top10);
		when(persistence.findMyRank(RANKING_DATE, CALCULATED_AT, 25L))
			.thenReturn(Optional.empty());

		PredictionLeaderboardQueryResult result = service.queryTop10(
			RANKING_DATE,
			CALCULATED_AT,
			25L
		);

		assertThat(result.myRank()).isNull();
		assertThat(result.hasNext()).isTrue();
		verify(cache).save(top10);
	}

	@Test
	void refreshesTop10WithoutQueryingMemberRank() {
		PredictionLeaderboardTop10Snapshot top10 = snapshot();
		when(persistence.findTop10(RANKING_DATE, CALCULATED_AT))
			.thenReturn(top10);

		assertThat(service.refreshTop10(RANKING_DATE, CALCULATED_AT))
			.isSameAs(top10);
		verify(cache).save(top10);
		verify(persistence, never()).findMyRank(
			RANKING_DATE,
			CALCULATED_AT,
			25L
		);
	}

	private PredictionLeaderboardTop10Snapshot snapshot() {
		return new PredictionLeaderboardTop10Snapshot(
			RANKING_DATE,
			CALCULATED_AT,
			List.of(entry(1L, 101L)),
			"next-cursor",
			true
		);
	}

	private PredictionLeaderboardEntry entry(long rank, long memberId) {
		return new PredictionLeaderboardEntry(
			rank,
			memberId,
			"member-" + memberId,
			3,
			1_500L,
			3_000L,
			new BigDecimal("200.0")
		);
	}
}
