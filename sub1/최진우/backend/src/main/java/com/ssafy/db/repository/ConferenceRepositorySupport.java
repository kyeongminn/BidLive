package com.ssafy.db.repository;

import java.util.List;
import java.util.Optional;

import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.jpa.impl.JPAQuery;
import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.QConference;

/**
 * 회의방 목록 검색/정렬 등 동적 쿼리 생성을 위한 구현 정의.
 */
@Repository
public class ConferenceRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;

    QConference qConference = QConference.conference;

    /**
     * 검색어(제목/설명)와 카테고리로 필터링한 회의방 목록을 정렬하여 조회한다.
     *
     * @param keyword    제목 또는 설명에 포함될 검색어. 비어있으면 전체 조회.
     * @param categoryId 카테고리 식별자. null 이면 전체 조회.
     * @param sort       latest(기본) | oldest | title
     */
    public List<Conference> findConferences(@Nullable String keyword, @Nullable Long categoryId, @Nullable String sort,
            int offset, int limit) {
        JPAQuery<Conference> query = jpaQueryFactory.selectFrom(qConference)
                .leftJoin(qConference.category).fetchJoin()
                .leftJoin(qConference.host).fetchJoin()
                .where(searchCondition(keyword, categoryId))
                .orderBy(orderCondition(sort));

        if (limit > 0) {
            query.offset(offset).limit(limit);
        }
        return query.fetch();
    }

    public long countConferences(@Nullable String keyword, @Nullable Long categoryId) {
        Long count = jpaQueryFactory.select(qConference.count()).from(qConference)
                .where(searchCondition(keyword, categoryId))
                .fetchOne();
        return count == null ? 0L : count;
    }

    public Optional<Conference> findConferenceById(Long conferenceId) {
        Conference conference = jpaQueryFactory.selectFrom(qConference)
                .leftJoin(qConference.category).fetchJoin()
                .leftJoin(qConference.host).fetchJoin()
                .where(qConference.id.eq(conferenceId))
                .fetchOne();
        return Optional.ofNullable(conference);
    }

    private BooleanBuilder searchCondition(@Nullable String keyword, @Nullable Long categoryId) {
        BooleanBuilder builder = new BooleanBuilder();
        if (StringUtils.isNotBlank(keyword)) {
            builder.and(qConference.title.containsIgnoreCase(keyword)
                    .or(qConference.description.containsIgnoreCase(keyword)));
        }
        if (categoryId != null) {
            builder.and(qConference.category.id.eq(categoryId));
        }
        return builder;
    }

    private OrderSpecifier<?> orderCondition(@Nullable String sort) {
        if ("oldest".equalsIgnoreCase(sort)) {
            return qConference.createdAt.asc();
        }
        if ("title".equalsIgnoreCase(sort)) {
            return qConference.title.asc();
        }
        return qConference.createdAt.desc();
    }
}
