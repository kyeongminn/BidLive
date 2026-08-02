package com.ssafy.bidlive.chat.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;

import com.ssafy.bidlive.chat.application.ChatModerationJob;
import com.ssafy.bidlive.chat.application.ChatModerationJobQueue;
import com.ssafy.bidlive.chat.domain.ChatMessageId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/** PostgreSQL 검열 작업 등록의 messageId 멱등성과 저장 필드를 검증합니다. */
@SpringBootTest
@Transactional
class JdbcChatModerationJobQueueAdapterIntegrationTest {

	private static final long MEMBER_ID = 981_001L;
	private static final long CATEGORY_ID = 982_001L;
	private static final long PRODUCT_ID = 983_001L;
	private static final long AUCTION_ID = 984_001L;
	private static final String MESSAGE_ID =
		"01J8W3P2N9KQ4T123456789ABC";

	@Autowired
	private ChatModerationJobQueue queue;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@BeforeEach
	void insertFixture() {
		jdbcTemplate.update("""
			INSERT INTO member (member_id, nickname, role, status)
			VALUES (?, '검열사용자', 'USER', 'ACTIVE')
			""", MEMBER_ID);
		jdbcTemplate.update("""
			INSERT INTO product_category
				(category_id, code, name, is_active, display_order)
			VALUES (?, 'TEST_ASYNC_MODERATION', '검열 테스트', TRUE, 9401)
			""", CATEGORY_ID);
		jdbcTemplate.update("""
			INSERT INTO product
				(product_id, seller_member_id, category_id, title,
				description, moderation_status)
			VALUES (?, ?, ?, '검열 상품', '검열 테스트', 'PASSED')
			""", PRODUCT_ID, MEMBER_ID, CATEGORY_ID);
		jdbcTemplate.update("""
			INSERT INTO auction_room
				(auction_room_id, product_id, reserve_price,
				duration_minutes, start_type, status)
			VALUES (?, ?, 1000, 10, 'IMMEDIATE', 'LIVE')
			""", AUCTION_ID, PRODUCT_ID);
		jdbcTemplate.update("""
			INSERT INTO chat_message (
				message_id, auction_room_id, sender_member_id, client_message_id,
				content, message_type, moderation_status, is_deleted,
				created_at
			)
			VALUES (?, ?, ?, '018f6f4e-2a61-7c00-a1b2-334455667788',
				'마스킹된 본문', 'CHAT', 'PENDING', FALSE,
				CURRENT_TIMESTAMP)
			""", MESSAGE_ID, AUCTION_ID, MEMBER_ID);
	}

	@Test
	void enqueuesSameMessageExactlyOnce() {
		Instant createdAt = Instant.parse("2026-08-02T01:00:00Z");
		ChatModerationJob job = new ChatModerationJob(
			AUCTION_ID,
			new ChatMessageId(MESSAGE_ID),
			MEMBER_ID,
			"마스킹된 본문",
			false,
			createdAt
		);

		assertThat(queue.enqueue(job)).isTrue();
		assertThat(queue.enqueue(job)).isFalse();
		assertThat(jdbcTemplate.queryForMap("""
			SELECT filtered_content, status, attempt_count
			FROM chat_moderation_job
			WHERE message_id = ?
			""", MESSAGE_ID))
			.containsEntry("filtered_content", "마스킹된 본문")
			.containsEntry("status", "PENDING")
			.containsEntry("attempt_count", 0);
	}
}
