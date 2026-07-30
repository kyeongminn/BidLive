package com.ssafy.bidlive.auction.application;

import com.ssafy.bidlive.auction.domain.PredictionErrorBand;

/**
 * 밴드별 집계. <b>개별 예측가는 절대 담지 않는다</b> —
 * 명세 §규칙: "종료 후 공개 가능한 집계 분포만 포함하고 다른 사용자의 개별 예측가는 반환하지 않는다".
 */
public record PredictionBandRow(PredictionErrorBand band, long participantCount, long totalPayoutAmount) {
}
