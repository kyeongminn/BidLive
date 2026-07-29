package com.ssafy.bidlive.prediction.api.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** 로그인 회원의 정산된 예측 통계와 현재 등급 및 획득 뱃지를 반환합니다. */
public record PredictionAchievementResponse(
	Long memberId,
	Integer predictionCount,
	Integer hitCount,
	BigDecimal hitRate,
	Long totalStakedPoints,
	Long totalRewardPoints,
	Grade grade,
	List<Badge> badges
) {

	public PredictionAchievementResponse {
		badges = List.copyOf(badges);
	}

	public record Grade(
		String code,
		String name,
		Long score
	) {
	}

	public record Badge(
		String badgeCode,
		String name,
		OffsetDateTime earnedAt
	) {
	}
}
