package com.ssafy.bidlive.chat.infrastructure.persistence;

import java.sql.Timestamp;

import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJobQueue;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** 비동기 검열 작업을 messageId 기준으로 한 번만 PostgreSQL에 등록합니다. */
@Repository
public class JdbcChatModerationJobQueueAdapter
	implements ChatModerationJobQueue {

	private static final String ENQUEUE = """
		INSERT INTO chat_moderation_job (
			auction_room_id,
			message_id,
			member_id,
			filtered_content,
			is_question,
			next_attempt_at,
			created_at,
			updated_at
		)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (message_id) DO NOTHING
		""";

	private final JdbcTemplate jdbcTemplate;

	public JdbcChatModerationJobQueueAdapter(JdbcTemplate jdbcTemplate) {
		this.jdbcTemplate = jdbcTemplate;
	}

	@Override
	public boolean enqueue(ChatModerationJob job) {
		Timestamp createdAt = Timestamp.from(job.createdAt());
		return jdbcTemplate.update(
			ENQUEUE,
			job.auctionId(),
			job.messageId().value(),
			job.memberId(),
			job.filteredContent(),
			job.question(),
			createdAt,
			createdAt,
			createdAt
		) == 1;
	}
}
