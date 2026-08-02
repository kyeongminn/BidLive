package com.ssafy.bidlive.chat.infrastructure.gms;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.bidlive.chat.application.ChatLlmFailureCode;
import com.ssafy.bidlive.chat.application.ChatLlmModerationException;
import com.ssafy.bidlive.chat.application.ChatModerationDecision;
import com.ssafy.bidlive.chat.application.ChatModerationJudgement;
import com.ssafy.bidlive.chat.application.ChatModerationReason;
import org.junit.jupiter.api.Test;
import org.springframework.web.reactive.function.client.WebClient;

/** GMS 채팅 검열 응답의 정상 판정과 비공개 오류 변환을 검증합니다. */
class GmsChatLlmModerationGatewayTest {

	private final GmsChatLlmModerationGateway gateway =
		new GmsChatLlmModerationGateway(
			WebClient.builder().baseUrl("http://localhost").build(),
			new ObjectMapper(),
			"test-model",
			Duration.ofSeconds(1)
		);

	@Test
	void parsesValidJudgement() {
		String response = "{\"choices\":[{\"message\":{\"content\":"
			+ "\"{\\\"decision\\\":\\\"BLOCKED\\\",\\\"reason\\\":"
			+ "\\\"OFF_PLATFORM_TRADE\\\"}\"}}]}";

		assertThat(gateway.parse(response)).isEqualTo(
			new ChatModerationJudgement(
				ChatModerationDecision.BLOCKED,
				ChatModerationReason.OFF_PLATFORM_TRADE
			)
		);
	}

	@Test
	void rejectsInvalidSchemaWithoutLeakingBody() {
		assertThatThrownBy(() -> gateway.parse("{\"unexpected\":true}"))
			.isInstanceOf(ChatLlmModerationException.class)
			.satisfies(exception -> assertThat(
				((ChatLlmModerationException) exception).failureCode()
			).isEqualTo(ChatLlmFailureCode.LLM_RESPONSE_INVALID))
			.hasMessage("LLM_RESPONSE_INVALID");
	}
}
