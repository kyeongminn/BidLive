package com.ssafy.bidlive.chat.infrastructure.gms;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeoutException;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.bidlive.chat.application.ChatLlmFailureCode;
import com.ssafy.bidlive.chat.application.ChatLlmModerationException;
import com.ssafy.bidlive.chat.application.ChatLlmModerationGateway;
import com.ssafy.bidlive.chat.application.ChatModerationDecision;
import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJudgement;
import com.ssafy.bidlive.chat.application.ChatModerationReason;
import org.springframework.http.MediaType;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientException;

/** GMS 호환 Chat Completions API로 마스킹된 채팅을 한 번 판정합니다. */
public class GmsChatLlmModerationGateway
	implements ChatLlmModerationGateway {

	private static final String PATH = "/chat/completions";
	private static final String SYSTEM_PROMPT = """
		Classify a marketplace live-chat message. Return JSON only with
		decision=ALLOW|WARNING|BLOCKED|QUESTION_FILTERED and
		reason=SAFE|OFF_PLATFORM_TRADE|TOXIC_CONTENT|DUPLICATE_QUESTION|NOT_A_QUESTION.
		Use BLOCKED for severe toxic or prohibited off-platform trade attempts.
		Use WARNING for suspicious but non-severe attempts.
		For question=true, use QUESTION_FILTERED for duplicate or non-question text.
		""";

	private final WebClient webClient;
	private final ObjectMapper objectMapper;
	private final String model;
	private final Duration timeout;

	public GmsChatLlmModerationGateway(
		WebClient webClient,
		ObjectMapper objectMapper,
		String model,
		Duration timeout
	) {
		this.webClient = webClient;
		this.objectMapper = objectMapper;
		this.model = model;
		this.timeout = timeout;
	}

	@Override
	public ChatModerationJudgement moderate(ChatModerationJob job) {
		Map<String, Object> input = Map.of(
			"messageId", job.messageId().value(),
			"filteredContent", job.filteredContent(),
			"question", job.question()
		);
		Map<String, Object> body = Map.of(
			"model", model,
			"temperature", 0,
			"messages", List.of(
				Map.of("role", "system", "content", SYSTEM_PROMPT),
				Map.of("role", "user", "content", input.toString())
			)
		);

		try {
			String response = webClient.post()
				.uri(PATH)
				.contentType(MediaType.APPLICATION_JSON)
				.bodyValue(body)
				.retrieve()
				.bodyToMono(String.class)
				.timeout(timeout)
				.block();
			return parse(response);
		} catch (ChatLlmModerationException exception) {
			throw exception;
		} catch (RuntimeException exception) {
			if (hasTimeoutCause(exception)) {
				throw failure(ChatLlmFailureCode.LLM_TIMEOUT, true, exception);
			}
			if (exception instanceof WebClientException) {
				throw failure(
					ChatLlmFailureCode.LLM_TRANSPORT_ERROR,
					true,
					exception
				);
			}
			throw failure(
				ChatLlmFailureCode.LLM_TRANSPORT_ERROR,
				true,
				exception
			);
		}
	}

	ChatModerationJudgement parse(String response) {
		try {
			if (response == null || response.isBlank()) {
				throw new JsonProcessingException("empty response") { };
			}
			JsonNode root = objectMapper.readTree(response);
			JsonNode content = root.path("choices").path(0)
				.path("message").path("content");
			if (!content.isTextual()) {
				throw new JsonProcessingException("missing content") { };
			}
			JsonNode judgement = objectMapper.readTree(content.asText());
			ChatModerationDecision decision = ChatModerationDecision.valueOf(
				judgement.path("decision").asText()
			);
			ChatModerationReason reason = ChatModerationReason.valueOf(
				judgement.path("reason").asText()
			);
			return new ChatModerationJudgement(decision, reason);
		} catch (JsonProcessingException | IllegalArgumentException exception) {
			throw failure(
				ChatLlmFailureCode.LLM_RESPONSE_INVALID,
				false,
				exception
			);
		}
	}

	private static boolean hasTimeoutCause(Throwable throwable) {
		Throwable current = throwable;
		while (current != null) {
			if (current instanceof TimeoutException) {
				return true;
			}
			current = current.getCause();
		}
		return false;
	}

	private static ChatLlmModerationException failure(
		ChatLlmFailureCode code,
		boolean retryable,
		Throwable cause
	) {
		return new ChatLlmModerationException(code, retryable, cause);
	}
}
