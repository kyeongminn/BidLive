package com.ssafy.bidlive.auction.application;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 오차 밴드 4종. 「예측 고정 배당 정산」(PRED-03)이 단일 소스다 —
 * <i>1% 이내 ×5, 3% 이내 ×3, 5% 이내 ×1, 그 외 0</i>.
 *
 * <p>⚠️ 여기서 오차율을 계산하지 않는다. 저장된 {@code reward_multiplier}를 밴드 이름으로 옮길 뿐이다 —
 * 배수 정책이 바뀌어도 지난 경매 결과가 흔들리면 안 되기 때문이다.
 *
 * <p>⚠️ {@code prediction.domain.PredictionSettlementBand}와 <b>같은 값 집합을 공유한다.</b>
 * 모듈 경계를 넘지 않으려고 이름만 다시 적었으므로, 저쪽이 바뀌면 여기도 같이 고쳐야 한다.
 * ({@code REFUNDED}는 오차 밴드가 아니라 유찰 환불이라 여기 없다 — 배수가 ×1로 같아
 * {@code WITHIN_5}와 섞이는 것이 리뷰에서 잡힌 버그다.)
 */
public final class PredictionBands {

	private static final Map<Integer, String> BAND_BY_MULTIPLIER = Map.of(
		5, "WITHIN_1",
		3, "WITHIN_3",
		1, "WITHIN_5",
		0, "MISS"
	);

	/** 응답 순서. 적중이 큰 것부터 — 화면이 위에서부터 읽는다 */
	private static final List<String> ORDER = List.of("WITHIN_1", "WITHIN_3", "WITHIN_5", "MISS");
	private static final Map<String, Integer> MULTIPLIER_BY_BAND = Map.of(
		"WITHIN_1", 5,
		"WITHIN_3", 3,
		"WITHIN_5", 1,
		"MISS", 0
	);

	private PredictionBands() {
	}

	/** 저장된 배수 → 밴드 이름. 알 수 없는 값은 집계에서 뺀다(조용히 MISS로 만들지 않는다) */
	public static String nameOf(int multiplier) {
		return BAND_BY_MULTIPLIER.get(multiplier);
	}

	/**
	 * 비어 있는 밴드를 0으로 채워 <b>항상 4줄</b>을 만든다.
	 * PRED-02 「예측 결과 분포 조회」도 4밴드를 항상 내려주므로 두 화면이 같은 모양을 받는다 —
	 * 없는 밴드를 빼면 화면이 "0명"과 "집계 안 됨"을 구분하지 못한다.
	 */
	public static List<PredictionBandRow> fill(List<PredictionBandRow> counted) {
		Map<String, PredictionBandRow> byBand = new LinkedHashMap<>();
		counted.forEach(row -> byBand.put(row.band(), row));
		List<PredictionBandRow> filled = new ArrayList<>(ORDER.size());
		for (String band : ORDER) {
			filled.add(byBand.getOrDefault(
				band,
				new PredictionBandRow(band, 0L, MULTIPLIER_BY_BAND.get(band), 0L)
			));
		}
		return List.copyOf(filled);
	}
}
