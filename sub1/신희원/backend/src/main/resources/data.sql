-- 초기 데이터 - 서버 기동 시 테이블에 아래 정보가 없으면 삽입된다. (INSERT IGNORE로 재기동 시 중복 삽입 방지)

INSERT IGNORE INTO user (id, department, position, name, user_id, password) VALUES
(1, 'SSAFY', '교육생', '홍길동', 'test-1', '$2a$12$5Hplc8ALJ1xIRV9KiyJ6Wee..Pw6VfXTutyRo.tywLFBGiMAdM3UG');

INSERT IGNORE INTO conference_category (id, name) VALUES
(1, '업무'),
(2, '교육'),
(3, '기타');

-- 홈 화면 방 목록 확인용 샘플 방 데이터
INSERT IGNORE INTO conference (id, owner_id, conference_category, call_start_time, call_end_time, thumbnail_url, title, description, is_active) VALUES
(1, 1, 1, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 1 HOUR, NULL, '주간 업무 회의', '이번 주 진행 상황을 공유하는 업무 회의입니다.', false),
(2, 1, 2, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 2 HOUR, NULL, 'SSAFY 알고리즘 스터디', '알고리즘 문제 풀이를 함께 진행하는 교육 세션입니다.', false),
(3, 1, 3, DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 1 HOUR, NULL, '자유 잡담방', '편하게 이야기 나누는 방입니다.', false),
(4, 1, 1, NOW(), NULL, NULL, '프로젝트 킥오프 회의', '신규 프로젝트 착수 회의입니다.', true),
(5, 1, 2, DATE_ADD(NOW(), INTERVAL 1 DAY), NULL, NULL, 'CS 스터디 모집', 'CS 지식 학습을 위한 스터디 모집 회의입니다.', false),
(6, 1, 3, DATE_ADD(NOW(), INTERVAL 2 DAY), NULL, NULL, '회고 미팅', '지난 스프린트 회고를 진행하는 미팅입니다.', false);

-- 지난 회의 이력 확인용 샘플 데이터 (action: 0=CREATE, 1=JOIN, 2=EXIT)
INSERT IGNORE INTO conference_history (id, conference_id, user_id, action, inserted_time) VALUES
(1, 1, 1, 0, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 2, 1, 0, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(3, 2, 1, 2, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 2 HOUR),
(4, 3, 1, 1, DATE_SUB(NOW(), INTERVAL 3 DAY));
