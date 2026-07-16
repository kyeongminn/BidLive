package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.entity.QConferenceHistory;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class ConferenceHistoryRepositorySupport {
    private final JPAQueryFactory queryFactory;

    public ConferenceHistoryRepositorySupport(JPAQueryFactory queryFactory) {
        this.queryFactory = queryFactory;
    }

    public List<ConferenceHistory> findByUserId(Long userId) {
        QConferenceHistory history = QConferenceHistory.conferenceHistory;
        return queryFactory.selectFrom(history)
                .where(history.user.id.eq(userId))
                .orderBy(history.createdAt.desc())
                .fetch();
    }
}
