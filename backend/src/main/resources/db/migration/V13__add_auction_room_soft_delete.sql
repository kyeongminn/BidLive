-- 경매방 삭제(ROOM-04)를 논리 삭제로 구현하기 위한 컬럼이다.
--
-- 물리 삭제를 고르지 않은 이유: 「경매방 상세 조회」(ROOM-03)가 삭제된 방에 대해
-- 410 `AUCTION_DELETED`를 반환하도록 정해져 있다. 행을 지우면 "없는 방"과 "삭제된 방"을
-- 구분할 수단이 사라져 그 계약을 영구히 만족할 수 없다.
ALTER TABLE auction_room
    ADD COLUMN deleted_at TIMESTAMPTZ;

-- 공개 조회는 전부 삭제되지 않은 방만 본다. 기존 인덱스는 삭제 여부를 모르므로
-- 목록(ROOM-02)의 상태·예정시각 정렬용 부분 인덱스를 따로 둔다.
CREATE INDEX idx_auction_room_live_status_schedule
    ON auction_room (status, scheduled_at)
    WHERE deleted_at IS NULL;
