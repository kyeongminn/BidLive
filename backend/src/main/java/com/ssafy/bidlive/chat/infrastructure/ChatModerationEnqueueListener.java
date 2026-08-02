package com.ssafy.bidlive.chat.infrastructure;

import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJobQueue;
import com.ssafy.bidlive.chat.domain.ChatMessage;
import com.ssafy.bidlive.chat.domain.ChatMessageCreatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** 저장이 커밋된 채팅을 원문 없이 비동기 검열 큐에 등록합니다. */
@Component
public class ChatModerationEnqueueListener {

	private static final Logger log = LoggerFactory.getLogger(
		ChatModerationEnqueueListener.class
	);
	private final ChatModerationJobQueue jobQueue;

	public ChatModerationEnqueueListener(ChatModerationJobQueue jobQueue) {
		this.jobQueue = jobQueue;
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onCreated(ChatMessageCreatedEvent event) {
		ChatMessage message = event.message();
		try {
			jobQueue.enqueue(new ChatModerationJob(
				message.auctionId(),
				message.messageId(),
				message.memberId(),
				message.content().value(),
				message.isQuestion(),
				message.createdAt()
			));
		} catch (RuntimeException exception) {
			log.error(
				"chat moderation enqueue failed: failureType={}",
				exception.getClass().getSimpleName()
			);
		}
	}
}
