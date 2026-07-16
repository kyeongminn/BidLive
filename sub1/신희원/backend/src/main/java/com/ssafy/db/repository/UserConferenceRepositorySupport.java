package com.ssafy.db.repository;

import com.querydsl.jpa.impl.JPAQueryFactory;
import com.ssafy.db.entity.QUserConference;
import com.ssafy.db.entity.UserConference;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Repository;

/**
 * 유저-컨퍼런스 참여 관계 모델 관련 디비 쿼리 생성을 위한 구현 정의.
 */
@Repository
public class UserConferenceRepositorySupport {
    @Autowired
    private JPAQueryFactory jpaQueryFactory;
    QUserConference qUserConference = QUserConference.userConference;

    public List<UserConference> findParticipantsByConferenceId(Long conferenceId) {
        return jpaQueryFactory.select(qUserConference).from(qUserConference)
                .where(qUserConference.conferenceId.eq(conferenceId)).fetch();
    }
}
