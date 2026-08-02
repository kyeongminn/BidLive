package com.ssafy.bidlive.chat.infrastructure;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.time.Instant;
import java.util.Set;

import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJobQueue;
import com.ssafy.bidlive.chat.domain.ChatMessage;
import com.ssafy.bidlive.chat.domain.ChatMessageContent;
import com.ssafy.bidlive.chat.domain.ChatMessageCreatedEvent;
import com.ssafy.bidlive.chat.domain.ChatMessageId;
import com.ssafy.bidlive.chat.domain.ClientMessageId;
import org.junit.jupiter.api.Test;

/** 비동기 검열 작업에 CHAT-03 이후 본문만 전달되는지 검증합니다. */
class ChatModerationEnqueueListenerTest {

	@Test
	void enqueuesFilteredContentWithoutRawContent() {
		ChatModerationJobQueue queue = mock(ChatModerationJobQueue.class);
		ChatModerationEnqueueListener listener =
			new ChatModerationEnqueueListener(queue);
		Instant createdAt = Instant.parse("2026-08-02T01:00:00Z");
		ChatMessage message = new ChatMessage(
			new ChatMessageId("01J8W3P2N9KQ4T123456789ABC"),
			new ClientMessageId("018f6f4e-2a61-7c00-a1b2-334455667788"),
			42L,
			7L,
			"사용자",
			new ChatMessageContent("마스킹된 연락처 ********"),
			false,
			Set.of(),
			createdAt
		);

		listener.onCreated(new ChatMessageCreatedEvent(message));

		verify(queue).enqueue(new ChatModerationJob(
			42L,
			message.messageId(),
			7L,
			"마스킹된 연락처 ********",
			false,
			createdAt
		));
	}
}
