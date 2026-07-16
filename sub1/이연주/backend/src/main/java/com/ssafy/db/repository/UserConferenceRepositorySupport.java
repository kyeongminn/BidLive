package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.QUserConference;
import com.ssafy.db.entity.UserConference;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserConferenceRepositorySupport {
    private final JPAQueryFactory queryFactory;

    public UserConferenceRepositorySupport(JPAQueryFactory queryFactory) {
        this.queryFactory = queryFactory;
    }

    public List<UserConference> findParticipants(Long conferenceId) {
        QUserConference participant = QUserConference.userConference;
        return queryFactory.selectFrom(participant)
                .join(participant.user).fetchJoin()
                .where(participant.conference.id.eq(conferenceId))
                .orderBy(participant.joinedAt.asc())
                .fetch();
    }

    public long countParticipants(Long conferenceId) {
        QUserConference participant = QUserConference.userConference;
        return queryFactory.selectFrom(participant)
                .where(participant.conference.id.eq(conferenceId))
                .fetchCount();
    }

    public Optional<UserConference> findMembership(Long userId, Long conferenceId) {
        QUserConference participant = QUserConference.userConference;
        return Optional.ofNullable(queryFactory.selectFrom(participant)
                .where(participant.user.id.eq(userId), participant.conference.id.eq(conferenceId))
                .fetchOne());
    }
}
