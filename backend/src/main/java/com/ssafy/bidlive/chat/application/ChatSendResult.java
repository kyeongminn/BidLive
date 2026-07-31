package com.ssafy.bidlive.chat.application;

import java.util.Objects;

import com.ssafy.bidlive.chat.domain.ChatMessage;

/** 멱등 저장 결과와 신규 이벤트 발행 여부를 함께 전달한다. */
public record ChatSendResult(
	ChatMessage message,
	boolean created
) {

	public ChatSendResult {
		Objects.requireNonNull(message, "message");
	}

	public static ChatSendResult created(ChatMessage message) {
		return new ChatSendResult(message, true);
	}

	public static ChatSendResult existing(ChatMessage message) {
		return new ChatSendResult(message, false);
	}
}
