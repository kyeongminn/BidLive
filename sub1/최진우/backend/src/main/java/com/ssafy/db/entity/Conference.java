package com.ssafy.db.entity;

import java.time.LocalDateTime;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.FetchType;
import javax.persistence.JoinColumn;
import javax.persistence.ManyToOne;

import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 모델 정의.
 */
@Entity
@Getter
@Setter
public class Conference extends BaseEntity {
    @Column(nullable = false, length = 100)
    String title;

    @Column(length = 1000)
    String description;

    String thumbnailUrl;

    @Column(nullable = false)
    Integer maxParticipants = 8;

    /** OPEN: 진행 중, CLOSED: 종료됨 */
    @Column(nullable = false, length = 20)
    String status = "OPEN";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    ConferenceCategory category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "host_id")
    User host;

    @Column(nullable = false)
    LocalDateTime createdAt = LocalDateTime.now();
}
