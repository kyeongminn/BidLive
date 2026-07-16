package com.ssafy.api.service;

import java.util.List;

import com.ssafy.db.entity.Conference;

/**
 *	컨퍼런스(화상 회의 방) 관련 비즈니스 로직 처리를 위한 서비스 인터페이스 정의.
 */
public interface ConferenceService {
	List<Conference> searchConferences(String title, Long categoryId, String sort);
	Conference getConferenceById(Long id);
}
