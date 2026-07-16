package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.querydsl.core.types.Projections;
import com.ssafy.api.response.ConferenceSummaryRes;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.QConference;
import com.ssafy.db.entity.QUserConference;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ConferenceRepositorySupport {
    private final JPAQueryFactory queryFactory;

    public ConferenceRepositorySupport(JPAQueryFactory queryFactory) {
        this.queryFactory = queryFactory;
    }

    public List<Conference> findAllWithOwnerAndCategory() {
        QConference conference = QConference.conference;
        return queryFactory.selectFrom(conference)
                .join(conference.owner).fetchJoin()
                .join(conference.category).fetchJoin()
                .orderBy(conference.createdAt.desc())
                .fetch();
    }

    public Optional<Conference> findByIdWithOwnerAndCategory(Long id) {
        QConference conference = QConference.conference;
        return Optional.ofNullable(queryFactory.selectFrom(conference)
                .join(conference.owner).fetchJoin()
                .join(conference.category).fetchJoin()
                .where(conference.id.eq(id))
                .fetchOne());
    }

    public List<ConferenceSummaryRes> findAllSummariesWithParticipantCount() {
        QConference conference = QConference.conference;
        QUserConference participant = QUserConference.userConference;
        return queryFactory
                .select(Projections.constructor(ConferenceSummaryRes.class,
                        conference.id,
                        conference.title,
                        conference.description,
                        conference.owner.userId,
                        conference.owner.name,
                        conference.category.id,
                        conference.category.name,
                        participant.id.count()))
                .from(conference)
                .join(conference.owner)
                .join(conference.category)
                .leftJoin(participant).on(participant.conference.eq(conference))
                .groupBy(conference.id, conference.title, conference.description,
                        conference.owner.userId, conference.owner.name,
                        conference.category.id, conference.category.name)
                .orderBy(conference.createdAt.desc())
                .fetch();
    }
}
