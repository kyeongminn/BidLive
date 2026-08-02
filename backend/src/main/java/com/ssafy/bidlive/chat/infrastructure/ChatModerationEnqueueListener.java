package com.ssafy.bidlive.chat.infrastructure;

import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJobQueue;
import com.ssafy.bidlive.chat.domain.ChatMessage;
import com.ssafy.bidlive.chat.domain.ChatMessageCreatedEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 저장이 커밋된 채팅을 원문 없이 비동기 검열 큐에 등록합니다. */
@Component
public class ChatModerationEnqueueListener {

	private final ChatModerationJobQueue jobQueue;

	public ChatModerationEnqueueListener(ChatModerationJobQueue jobQueue) {
		this.jobQueue = jobQueue;
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onCreated(ChatMessageCreatedEvent event) {
		ChatMessage message = event.message();
		jobQueue.enqueue(new ChatModerationJob(
			message.auctionId(),
			message.messageId(),
			message.memberId(),
			message.content().value(),
			message.isQuestion(),
			message.createdAt()
		));
	}
}
