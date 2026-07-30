package com.ssafy.bidlive.auction.domain;

import java.math.BigDecimal;

/**
 * 예측 오차 밴드. 「예측 고정 배당 정산」(PRED-03) 비고가 단일 소스다 —
 * <i>1% 이내 ×5, 3% 이내 ×3, 5% 이내 ×1, 그 외 0</i>.
 *
 * <p>⚠️ <b>구간(bucket) 선택 설계가 아니다.</b> 사용자는 금액 하나를 입력하고, 밴드는 정산
 * 시점에 오차율로 계산된다. 가격 구간을 고르는 설계는 폐기됐다(S15P11A704-323).
 */
public enum PredictionErrorBand {
	WITHIN_1(5),
	WITHIN_3(3),
	WITHIN_5(1),
	MISS(0);

	private static final BigDecimal ONE_PERCENT = new BigDecimal("0.01");
	private static final BigDecimal THREE_PERCENT = new BigDecimal("0.03");
	private static final BigDecimal FIVE_PERCENT = new BigDecimal("0.05");

	private final int multiplier;

	PredictionErrorBand(int multiplier) {
		this.multiplier = multiplier;
	}

	public int multiplier() {
		return multiplier;
	}

	/**
	 * {@code prediction_result.error_rate}(비율, 0.012 = 1.2%)를 밴드로 옮긴다.
	 * 유찰 환불 행은 오차율이 없으므로 {@code null}을 그대로 받아 {@code MISS}로 떨어뜨리지 않는다.
	 */
	public static PredictionErrorBand of(BigDecimal errorRate) {
		if (errorRate == null) {
			return null;
		}
		if (errorRate.compareTo(ONE_PERCENT) <= 0) {
			return WITHIN_1;
		}
		if (errorRate.compareTo(THREE_PERCENT) <= 0) {
			return WITHIN_3;
		}
		if (errorRate.compareTo(FIVE_PERCENT) <= 0) {
			return WITHIN_5;
		}
		return MISS;
	}
}
