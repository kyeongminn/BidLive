package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.QUserConference;
import com.ssafy.db.entity.UserConference;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class UserConferenceRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QUserConference qUserConference = QUserConference.userConference;

    public long countParticipantsByConferenceId(Long conferenceId) {
        return jpaQueryFactory.selectFrom(qUserConference)
                .where(qUserConference.conference.id.eq(conferenceId))
                .fetchCount();
    }

    public List<UserConference> findAllByUserId(Long userId) {
        return jpaQueryFactory.selectFrom(qUserConference)
                .where(qUserConference.user.id.eq(userId)).fetch();
    }
}
