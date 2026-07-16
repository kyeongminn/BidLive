package com.ssafy.db.repository;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.User;
import com.ssafy.db.entity.UserConference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserConferenceRepository extends JpaRepository<UserConference, Long> {
    List<UserConference> findAllByConference(Conference conference);

    List<UserConference> findAllByUser(User user);

    long countByConference(Conference conference);

    void deleteAllByUser(User user);

    void deleteAllByConference(Conference conference);
}
