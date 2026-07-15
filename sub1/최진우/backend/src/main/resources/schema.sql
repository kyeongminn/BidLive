-- 애플리케이션 기동 시 spring.sql.init 에 의해 자동 실행되는 DDL 스크립트.
-- JPA(ddl-auto=none) 대신 본 스크립트가 스키마의 기준(source of truth) 이다.

CREATE TABLE IF NOT EXISTS `user` (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    user_id     VARCHAR(16)  NOT NULL,
    password    VARCHAR(255) NOT NULL,
    name        VARCHAR(30)  NULL,
    department  VARCHAR(30)  NULL,
    `position`  VARCHAR(30)  NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_user_id (user_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS conference_category (
    id   BIGINT      NOT NULL AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS conference (
    id               BIGINT        NOT NULL AUTO_INCREMENT,
    title            VARCHAR(100)  NOT NULL,
    description      VARCHAR(1000) NULL,
    thumbnail_url    VARCHAR(255)  NULL,
    max_participants INT           NOT NULL DEFAULT 8,
    status           VARCHAR(20)   NOT NULL DEFAULT 'OPEN',
    category_id      BIGINT        NULL,
    host_id          BIGINT        NULL,
    created_at       DATETIME(6)   NOT NULL,
    PRIMARY KEY (id),
    KEY idx_conference_title (title),
    KEY idx_conference_created_at (created_at),
    CONSTRAINT fk_conference_category FOREIGN KEY (category_id) REFERENCES conference_category (id),
    CONSTRAINT fk_conference_host FOREIGN KEY (host_id) REFERENCES `user` (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS conference_history (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    conference_id BIGINT      NULL,
    user_id       BIGINT      NULL,
    joined_at     DATETIME(6) NOT NULL,
    left_at       DATETIME(6) NULL,
    PRIMARY KEY (id),
    KEY idx_history_user (user_id),
    CONSTRAINT fk_history_conference FOREIGN KEY (conference_id) REFERENCES conference (id),
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES `user` (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_general_ci;
