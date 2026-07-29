package com.ssafy.bidlive.prediction.domain;

/** 낙찰가 오차 구간에 따른 예측 정산 배수를 정의한다. */
public enum PredictionSettlementBand {
	WITHIN_1(5),
	WITHIN_3(3),
	WITHIN_5(1),
	MISS(0),
	REFUNDED(1);

	private final int rewardMultiplier;

	PredictionSettlementBand(int rewardMultiplier) {
		this.rewardMultiplier = rewardMultiplier;
	}

	public int rewardMultiplier() {
		return rewardMultiplier;
	}
}
