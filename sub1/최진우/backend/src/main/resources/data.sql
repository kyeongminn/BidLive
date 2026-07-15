-- 애플리케이션 기동 시 spring.sql.init 에 의해 자동 실행되는 초기 데이터 스크립트.
-- id 를 명시하고 INSERT IGNORE 를 사용하므로 재기동해도 중복 삽입되지 않는다.
-- 시드 계정의 평문 비밀번호는 모두 ssafy123! (BCrypt 해시로 저장)

INSERT IGNORE INTO `user` (id, user_id, password, name, department, `position`) VALUES
    (1, 'ssafy_web', '$2b$10$cAsJ/.qnhf7MxYRb6qi0GelsFEwkdS0WYmtmQxNhENNkTMoOJb47K', '김싸피', '개발1팀', '팀장'),
    (2, 'hong', '$2b$10$cAsJ/.qnhf7MxYRb6qi0GelsFEwkdS0WYmtmQxNhENNkTMoOJb47K', '홍길동', '개발2팀', '사원'),
    (3, 'lee', '$2b$10$cAsJ/.qnhf7MxYRb6qi0GelsFEwkdS0WYmtmQxNhENNkTMoOJb47K', '이순신', '기획팀', '과장');

INSERT IGNORE INTO conference_category (id, name) VALUES
    (1, '스터디'),
    (2, '회의'),
    (3, '세미나'),
    (4, '면접');

INSERT IGNORE INTO conference (id, title, description, thumbnail_url, max_participants, status, category_id, host_id, created_at) VALUES
    (1, '알고리즘 스터디', '매주 화요일 진행하는 코딩 테스트 대비 알고리즘 스터디 방입니다.', NULL, 8, 'OPEN', 1, 1, '2026-07-01 10:00:00.000000'),
    (2, '주간 팀 회의', '개발 1팀 주간 진행 상황 공유 회의입니다.', NULL, 10, 'OPEN', 2, 1, '2026-07-02 09:30:00.000000'),
    (3, 'Vue 3 세미나', 'Composition API 와 상태 관리 패턴을 다루는 사내 세미나입니다.', NULL, 30, 'OPEN', 3, 2, '2026-07-03 14:00:00.000000'),
    (4, '신입 개발자 면접', '2026 상반기 신입 개발자 채용 면접 방입니다.', NULL, 4, 'CLOSED', 4, 3, '2026-07-04 11:00:00.000000'),
    (5, 'CS 기초 스터디', '운영체제, 네트워크, 데이터베이스 기초를 함께 공부합니다.', NULL, 6, 'OPEN', 1, 2, '2026-07-05 20:00:00.000000'),
    (6, '스프링 부트 코드 리뷰', '백엔드 코드 리뷰 및 리팩터링 논의를 위한 방입니다.', NULL, 8, 'OPEN', 2, 3, '2026-07-06 16:00:00.000000'),
    (7, '디자인 시스템 논의', '공통 컴포넌트와 디자인 토큰 정의를 논의합니다.', NULL, 12, 'CLOSED', 2, 1, '2026-07-07 13:00:00.000000'),
    (8, 'WebRTC 딥다이브', 'Kurento 미디어 서버 구조와 시그널링 흐름을 정리합니다.', NULL, 20, 'OPEN', 3, 2, '2026-07-08 15:30:00.000000');

INSERT IGNORE INTO conference_history (id, conference_id, user_id, joined_at, left_at) VALUES
    (1, 4, 1, '2026-07-04 11:00:00.000000', '2026-07-04 12:10:00.000000'),
    (2, 7, 1, '2026-07-07 13:00:00.000000', '2026-07-07 14:00:00.000000'),
    (3, 1, 1, '2026-07-01 10:00:00.000000', '2026-07-01 11:30:00.000000'),
    (4, 4, 2, '2026-07-04 11:05:00.000000', '2026-07-04 12:10:00.000000'),
    (5, 3, 2, '2026-07-03 14:00:00.000000', '2026-07-03 15:20:00.000000'),
    (6, 7, 3, '2026-07-07 13:10:00.000000', '2026-07-07 14:00:00.000000');
