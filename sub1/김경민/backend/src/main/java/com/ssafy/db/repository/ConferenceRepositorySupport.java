package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.QConference;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ConferenceRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QConference qConference = QConference.conference;

    public Optional<Conference> findConferenceById(Long id) {
        Conference conference = jpaQueryFactory.selectFrom(qConference)
                .where(qConference.id.eq(id)).fetchOne();
        return Optional.ofNullable(conference);
    }

    public List<Conference> findConferencesByKeyword(String keyword) {
        return jpaQueryFactory.selectFrom(qConference)
                .where(qConference.title.contains(keyword)
                        .or(qConference.description.contains(keyword)))
                .fetch();
    }

    public List<Conference> findConferencesByOwnerId(Long ownerId) {
        return jpaQueryFactory.selectFrom(qConference)
                .where(qConference.owner.id.eq(ownerId)).fetch();
    }
}
