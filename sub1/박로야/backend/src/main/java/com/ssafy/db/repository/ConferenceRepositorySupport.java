package com.ssafy.db.repository;

import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.QConference;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

/**
 * 컨퍼런스(화상 회의 방) 모델 관련 디비 쿼리 생성을 위한 구현 정의.
 */
@Repository
public class ConferenceRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QConference qConference = QConference.conference;

    public Optional<Conference> findConferenceById(Long id) {
        Conference conference = jpaQueryFactory.select(qConference).from(qConference)
                .where(qConference.id.eq(id)).fetchOne();
        return Optional.ofNullable(conference);
    }

    public List<Conference> findConferencesByOwnerId(Long ownerId) {
        return jpaQueryFactory.select(qConference).from(qConference)
                .where(qConference.ownerId.eq(ownerId)).fetch();
    }

    /**
     * 방 목록 조회 - 제목 검색어, 카테고리, 정렬 조건에 따라 조회.
     *
     * @param title 제목에 포함된 검색어 (없으면 전체 조회)
     * @param categoryId 카테고리 id (없으면 전체 카테고리)
     * @param sort "oldest" 이면 오래된 순, 그 외(기본값)는 최신 순
     */
    public List<Conference> searchConferences(String title, Long categoryId, String sort) {
        BooleanBuilder where = new BooleanBuilder();
        if (StringUtils.hasText(title)) {
            where.and(qConference.title.containsIgnoreCase(title));
        }
        if (categoryId != null) {
            where.and(qConference.conferenceCategory.eq(categoryId));
        }

        OrderSpecifier<?> orderSpecifier = "oldest".equalsIgnoreCase(sort)
                ? qConference.callStartTime.asc()
                : qConference.callStartTime.desc();

        return jpaQueryFactory.select(qConference).from(qConference)
                .where(where)
                .orderBy(orderSpecifier)
                .fetch();
    }
}
