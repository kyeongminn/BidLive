package com.ssafy.bidlive.chat.application;

/** messageId 멱등 키로 비동기 검열 작업을 내구성 큐에 등록합니다. */
public interface ChatModerationJobQueue {

	boolean enqueue(ChatModerationJob job);
}
