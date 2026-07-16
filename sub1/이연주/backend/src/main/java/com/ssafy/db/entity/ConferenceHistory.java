package com.ssafy.db.entity;

import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.FetchType;
import javax.persistence.JoinColumn;
import javax.persistence.ManyToOne;
import javax.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "conference_history")
@Getter
@Setter
public class ConferenceHistory extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "conference_id", nullable = false)
    private Long conferenceId;

    @Column(name = "conference_title", nullable = false, length = 100)
    private String conferenceTitle;

    @Column(nullable = false, length = 20)
    private String action;

    private LocalDateTime joinedAt;
    private LocalDateTime leftAt;

    @Column(name = "webrtc_session_id", length = 150)
    private String webrtcSessionId;

    @Column(name = "socket_session_id", length = 150)
    private String socketSessionId;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
