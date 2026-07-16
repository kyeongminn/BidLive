package com.ssafy.db.repository;

import com.ssafy.db.entity.ConferenceCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ConferenceCategoryRepository extends JpaRepository<ConferenceCategory, Long> {
    Optional<ConferenceCategory> findByName(String name);
}
