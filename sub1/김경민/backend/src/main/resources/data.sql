INSERT IGNORE INTO `user` (`id`, `department`, `name`, `password`, `position`, `user_id`)
VALUES (1, 'SSAFY', '홍길동', '$2a$10$95ccFqzfK8OcAH0/l38qFe3LUDyqBwEK6qsb1fKd05E20CafY0ykO', '교육생', 'test-1');

INSERT IGNORE INTO `conference_category` (`id`, `name`) VALUES (1, '업무');
INSERT IGNORE INTO `conference_category` (`id`, `name`) VALUES (2, '교육');
INSERT IGNORE INTO `conference_category` (`id`, `name`) VALUES (3, '기타');
