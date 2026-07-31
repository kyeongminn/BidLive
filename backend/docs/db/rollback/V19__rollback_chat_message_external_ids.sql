-- Flyway Community에서는 자동 실행되지 않는 V19 수동 롤백 스크립트다.
ALTER TABLE chat_message
    DROP CONSTRAINT IF EXISTS uq_chat_message_sender_client_message,
    DROP CONSTRAINT IF EXISTS uq_chat_message_message_id,
    DROP COLUMN IF EXISTS client_message_id,
    DROP COLUMN IF EXISTS message_id;
