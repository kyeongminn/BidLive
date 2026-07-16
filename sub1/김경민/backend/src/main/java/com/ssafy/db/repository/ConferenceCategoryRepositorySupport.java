package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.ConferenceCategory;
import com.ssafy.db.entity.QConferenceCategory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ConferenceCategoryRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QConferenceCategory qConferenceCategory = QConferenceCategory.conferenceCategory;

    public List<ConferenceCategory> findAll() {
        return jpaQueryFactory.selectFrom(qConferenceCategory).fetch();
    }

    public Optional<ConferenceCategory> findById(Long id) {
        ConferenceCategory category = jpaQueryFactory.selectFrom(qConferenceCategory)
                .where(qConferenceCategory.id.eq(id)).fetchOne();
        return Optional.ofNullable(category);
    }
}
