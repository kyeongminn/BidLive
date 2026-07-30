package com.ssafy.bidlive.auction.application;

import com.ssafy.bidlive.auction.domain.PredictionErrorBand;

/**
 * 예측자 개인 정산.
 *
 * <p>결과값은 {@code HIT}/{@code MISS}/{@code REFUNDED}다 — 입찰의 {@code WON}/{@code LOST}와
 * 섞어 쓰지 않는다(S15P11A704-323에서 통일 확정).
 *
 * <p>{@code payoutAmount}는 {@code stakeAmount × multiplier}라 <b>원금이 포함된 값</b>이다
 * (PRED-03 §정산 규칙).
 */
public record PredictionSettlement(
	long predictionId,
	long predictedPrice,
	long stakeAmount,
	String result,
	PredictionErrorBand errorBand,
	Integer multiplier,
	Long payoutAmount,
	Long refundAmount
) {
}
