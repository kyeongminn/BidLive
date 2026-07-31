package com.ssafy.bidlive.prediction.application;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/** 상위 10명 캐시 결과와 DB에서 조회한 로그인 회원 순위를 결합한 결과다. */
public record PredictionLeaderboardQueryResult(
	LocalDate rankingDate,
	OffsetDateTime calculatedAt,
	List<PredictionLeaderboardEntry> items,
	PredictionLeaderboardEntry myRank,
	String nextCursor,
	boolean hasNext
) {

	public PredictionLeaderboardQueryResult {
		if (rankingDate == null || calculatedAt == null || items == null) {
			throw new IllegalArgumentException(
				"rankingDate, calculatedAt and items must not be null"
			);
		}
		items = List.copyOf(items);
	}
}
