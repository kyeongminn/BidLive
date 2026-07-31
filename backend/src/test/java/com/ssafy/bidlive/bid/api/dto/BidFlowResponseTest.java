package com.ssafy.bidlive.bid.api.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;

/** 입찰 흐름 응답의 공개 필드와 항목별 시간 형식을 검증한다. */
class BidFlowResponseTest {

	private final JsonMapper jsonMapper = JsonMapper.builder()
		.findAndAddModules()
		.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
		.build();

	@Test
	void serializesBidFlowResponseAccordingToApiContract() {
		BidFlowResponse response = new BidFlowResponse(
			100L,
			50_000L,
			74_000L,
			List.of(
				new BidFlowResponse.Item(
					"김**",
					62_000L,
					OffsetDateTime.parse("2026-07-21T20:04:10+09:00")
				),
				new BidFlowResponse.Item(
					"나",
					82_000L,
					OffsetDateTime.parse("2026-07-21T20:08:22+09:00")
				)
			)
		);

		JsonNode json = jsonMapper.valueToTree(response);

		assertThat(json.properties())
			.extracting(java.util.Map.Entry::getKey)
			.containsExactlyInAnyOrderElementsOf(Set.of(
				"auctionId",
				"reservePrice",
				"finalPrice",
				"items"
			));
		assertThat(json.get("auctionId").asLong()).isEqualTo(100L);
		assertThat(json.get("reservePrice").asLong()).isEqualTo(50_000L);
		assertThat(json.get("finalPrice").asLong()).isEqualTo(74_000L);
		assertThat(json.get("items")).hasSize(2);

		JsonNode firstItem = json.get("items").get(0);
		assertThat(firstItem.properties())
			.extracting(java.util.Map.Entry::getKey)
			.containsExactlyInAnyOrderElementsOf(Set.of(
				"bidderLabel",
				"amount",
				"submittedAt"
			));
		assertThat(firstItem.get("bidderLabel").asText()).isEqualTo("김**");
		assertThat(firstItem.get("amount").asLong()).isEqualTo(62_000L);
		assertThat(firstItem.get("submittedAt").asText())
			.isEqualTo("2026-07-21T20:04:10+09:00");

		JsonNode secondItem = json.get("items").get(1);
		assertThat(secondItem.get("bidderLabel").asText()).isEqualTo("나");
		assertThat(secondItem.get("amount").asLong()).isEqualTo(82_000L);
		assertThat(secondItem.get("submittedAt").asText())
			.isEqualTo("2026-07-21T20:08:22+09:00");
	}
}
