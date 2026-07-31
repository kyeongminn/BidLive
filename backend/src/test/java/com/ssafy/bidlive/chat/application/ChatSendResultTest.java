package com.ssafy.bidlive.chat.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Set;

import com.ssafy.bidlive.chat.domain.ChatMessage;
import com.ssafy.bidlive.chat.domain.ChatMessageContent;
import com.ssafy.bidlive.chat.domain.ChatMessageId;
import com.ssafy.bidlive.chat.domain.ClientMessageId;
import org.junit.jupiter.api.Test;

/** 신규 저장과 기존 멱등 결과의 이벤트 발행 구분을 검증한다. */
class ChatSendResultTest {

	@Test
	void marksCreatedMessageForPublication() {
		ChatSendResult result = ChatSendResult.created(message());

		assertThat(result.created()).isTrue();
	}

	@Test
	void marksExistingMessageAsDuplicate() {
		ChatSendResult result = ChatSendResult.existing(message());

		assertThat(result.created()).isFalse();
	}

	private static ChatMessage message() {
		return new ChatMessage(
			new ChatMessageId("01J8W3P2N9KQ4T123456789ABC"),
			new ClientMessageId(
				"018f6f4e-2a61-7c00-a1b2-334455667788"
			),
			10L,
			20L,
			"경매참여자",
			new ChatMessageContent("안녕하세요."),
			false,
			Set.of(),
			Instant.parse("2026-07-31T01:00:00Z")
		);
	}
}
