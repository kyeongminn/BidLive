package com.ssafy.bidlive.auction.application;

import java.math.BigDecimal;

/**
 * 조회자 본인의 예측과 정산. 정산 전이면 {@code resultStatus}·{@code payoutAmount}가 null이다
 * ({@code prediction}은 있는데 {@code prediction_result}가 아직 없는 구간).
 */
public record MyPredictionRow(
	long predictionId,
	long predictedPrice,
	long stakeAmount,
	String resultStatus,
	BigDecimal errorRate,
	Long payoutAmount
) {
}
