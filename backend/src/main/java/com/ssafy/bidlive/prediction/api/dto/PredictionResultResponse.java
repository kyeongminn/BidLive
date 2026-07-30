package com.ssafy.bidlive.prediction.api.dto;

import java.util.List;

/** 정산 완료된 경매의 오차 밴드별 예측 인원과 지급 합계를 반환한다. */
public record PredictionResultResponse(
	Long auctionId,
	String settlementStatus,
	List<BandResult> bands
) {

	public PredictionResultResponse {
		bands = List.copyOf(bands);
	}

	public record BandResult(
		String band,
		Long participantCount,
		Integer multiplier,
		Long totalPayoutAmount
	) {
	}
}
