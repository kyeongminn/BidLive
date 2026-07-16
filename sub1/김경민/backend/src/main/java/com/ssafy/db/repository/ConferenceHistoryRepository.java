package com.ssafy.db.repository;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ConferenceHistoryRepository extends JpaRepository<ConferenceHistory, Long> {
    List<ConferenceHistory> findAllByUserOrderByInsertedTimeDesc(User user);

    List<ConferenceHistory> findAllByConferenceOrderByInsertedTimeDesc(Conference conference);

    void deleteAllByUser(User user);

    void deleteAllByConference(Conference conference);
}
