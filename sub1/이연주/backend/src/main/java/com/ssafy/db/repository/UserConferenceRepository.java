package com.ssafy.db.repository;

import com.ssafy.db.entity.UserConference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserConferenceRepository extends JpaRepository<UserConference, Long> {
    Optional<UserConference> findByUserIdAndConferenceId(Long userId, Long conferenceId);
    List<UserConference> findAllByConferenceId(Long conferenceId);
    long countByConferenceId(Long conferenceId);
    void deleteAllByUserId(Long userId);
    void deleteAllByConferenceIdIn(List<Long> conferenceIds);
}
