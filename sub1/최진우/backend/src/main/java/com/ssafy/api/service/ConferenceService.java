package com.ssafy.api.service;

import java.util.List;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceCategory;

/**
 * 회의방 관련 비즈니스 로직 처리를 위한 서비스 인터페이스 정의.
 */
public interface ConferenceService {
	List<Conference> getConferences(String keyword, Long categoryId, String sort, int page, int size);

	long countConferences(String keyword, Long categoryId);

	Conference getConferenceById(Long conferenceId);

	List<ConferenceCategory> getConferenceCategories();
}
