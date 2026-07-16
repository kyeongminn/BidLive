package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.entity.QConferenceHistory;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

/**
 * 컨퍼런스 이력 모델 관련 디비 쿼리 생성을 위한 구현 정의.
 */
@Repository
public class ConferenceHistoryRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QConferenceHistory qConferenceHistory = QConferenceHistory.conferenceHistory;

    public List<ConferenceHistory> findHistoriesByUserId(Long userId) {
        return jpaQueryFactory.select(qConferenceHistory).from(qConferenceHistory)
                .where(qConferenceHistory.userId.eq(userId)).fetch();
    }
}
