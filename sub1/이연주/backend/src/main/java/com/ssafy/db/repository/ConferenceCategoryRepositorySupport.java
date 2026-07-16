package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.ConferenceCategory;
import com.ssafy.db.entity.QConferenceCategory;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ConferenceCategoryRepositorySupport {
    private final JPAQueryFactory queryFactory;

    public ConferenceCategoryRepositorySupport(JPAQueryFactory queryFactory) {
        this.queryFactory = queryFactory;
    }

    public List<ConferenceCategory> findAllByName() {
        QConferenceCategory category = QConferenceCategory.conferenceCategory;
        return queryFactory.selectFrom(category).orderBy(category.id.asc()).fetch();
    }

    public Optional<ConferenceCategory> findByName(String name) {
        QConferenceCategory category = QConferenceCategory.conferenceCategory;
        return Optional.ofNullable(queryFactory.selectFrom(category).where(category.name.eq(name)).fetchOne());
    }
}
