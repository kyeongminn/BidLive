package com.ssafy.db.repository;

import com.ssafy.db.entity.UserConference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 유저-컨퍼런스 참여 관계 모델 관련 디비 쿼리 생성을 위한 JPA Query Method 인터페이스 정의.
 */
@Repository
public interface UserConferenceRepository extends JpaRepository<UserConference, Long> {
    List<UserConference> findByConferenceId(Long conferenceId);
    List<UserConference> findByUserId(Long userId);
}
