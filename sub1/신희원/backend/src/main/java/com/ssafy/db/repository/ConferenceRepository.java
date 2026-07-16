package com.ssafy.db.repository;

import com.ssafy.db.entity.Conference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 컨퍼런스(화상 회의 방) 모델 관련 디비 쿼리 생성을 위한 JPA Query Method 인터페이스 정의.
 */
@Repository
public interface ConferenceRepository extends JpaRepository<Conference, Long> {
    // 유저가 생성(소유)한 컨퍼런스 목록 조회 - 회원 탈퇴 시 소유한 방 삭제에 사용.
    List<Conference> findByOwnerId(Long ownerId);
}
