package com.ssafy.db.repository;

import java.util.List;

import com.ssafy.db.entity.ConferenceHistory;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * 지난 회의 이력 모델 관련 디비 쿼리 생성을 위한 JPA Query Method 인터페이스 정의.
 */
@Repository
public interface ConferenceHistoryRepository extends JpaRepository<ConferenceHistory, Long> {
    // 언더스코어로 연관 엔티티의 프로퍼티 경로(user.id)를 명시한다.
    List<ConferenceHistory> findByUser_IdOrderByJoinedAtDesc(Long userId);

    List<ConferenceHistory> findByConference_IdOrderByJoinedAtDesc(Long conferenceId);
}
