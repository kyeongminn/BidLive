package com.ssafy.bidlive.prediction.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/** PRED-05 일일 예측 리더보드와 로그인 회원의 전체 순위를 반환한다. */
public record PredictionLeaderboardResponse(
	LocalDate rankingDate,
	OffsetDateTime calculatedAt,
	List<RankEntry> items,
	RankEntry myRank,
	String nextCursor,
	boolean hasNext
) {

	public PredictionLeaderboardResponse {
		items = List.copyOf(items);
	}

	public record RankEntry(
		Long rank,
		String nickname,
		Integer settledPredictionCount,
		Long totalStakedPoints,
		Long totalPayoutPoints,
		BigDecimal payoutRate
	) {
	}
}
