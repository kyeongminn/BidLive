package com.ssafy.bidlive.prediction.application;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import org.springframework.stereotype.Service;

/** 상위 10명 캐시와 DB 본인 순위 조회를 결합해 기본 리더보드를 구성한다. */
@Service
public class PredictionLeaderboardQueryService {

	private final PredictionLeaderboardTop10Cache cache;
	private final PredictionLeaderboardQueryPersistence persistence;

	public PredictionLeaderboardQueryService(
		PredictionLeaderboardTop10Cache cache,
		PredictionLeaderboardQueryPersistence persistence
	) {
		this.cache = cache;
		this.persistence = persistence;
	}

	public PredictionLeaderboardQueryResult queryTop10(
		LocalDate rankingDate,
		OffsetDateTime calculatedAt,
		long memberId
	) {
		validate(rankingDate, calculatedAt, memberId);
		PredictionLeaderboardTop10Snapshot top10 = cache.find(
			rankingDate,
			calculatedAt
		).orElseGet(() -> loadAndCache(rankingDate, calculatedAt));
		PredictionLeaderboardEntry myRank = persistence.findMyRank(
			rankingDate,
			calculatedAt,
			memberId
		).orElse(null);

		return new PredictionLeaderboardQueryResult(
			top10.rankingDate(),
			top10.calculatedAt(),
			top10.items(),
			myRank,
			top10.nextCursor(),
			top10.hasNext()
		);
	}

	public PredictionLeaderboardTop10Snapshot refreshTop10(
		LocalDate rankingDate,
		OffsetDateTime calculatedAt
	) {
		validateSnapshot(rankingDate, calculatedAt);
		return loadAndCache(rankingDate, calculatedAt);
	}

	private PredictionLeaderboardTop10Snapshot loadAndCache(
		LocalDate rankingDate,
		OffsetDateTime calculatedAt
	) {
		PredictionLeaderboardTop10Snapshot snapshot = persistence.findTop10(
			rankingDate,
			calculatedAt
		);
		cache.save(snapshot);
		return snapshot;
	}

	private void validate(
		LocalDate rankingDate,
		OffsetDateTime calculatedAt,
		long memberId
	) {
		validateSnapshot(rankingDate, calculatedAt);
		if (memberId <= 0) {
			throw new IllegalArgumentException("memberId must be positive");
		}
	}

	private void validateSnapshot(
		LocalDate rankingDate,
		OffsetDateTime calculatedAt
	) {
		if (rankingDate == null || calculatedAt == null) {
			throw new IllegalArgumentException(
				"rankingDate and calculatedAt must not be null"
			);
		}
	}
}
