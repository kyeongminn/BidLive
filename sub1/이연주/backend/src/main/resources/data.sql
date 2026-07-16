INSERT INTO `user` (id, department, name, password, position, user_id)
VALUES (1, 'SSAFY', '홍길동', '12345', '교육생', 'test-1')
ON DUPLICATE KEY UPDATE user_id = VALUES(user_id);

INSERT INTO conference_category (id, name) VALUES (1, '업무')
ON DUPLICATE KEY UPDATE name = VALUES(name);
INSERT INTO conference_category (id, name) VALUES (2, '교육')
ON DUPLICATE KEY UPDATE name = VALUES(name);
INSERT INTO conference_category (id, name) VALUES (3, '기타')
ON DUPLICATE KEY UPDATE name = VALUES(name);
