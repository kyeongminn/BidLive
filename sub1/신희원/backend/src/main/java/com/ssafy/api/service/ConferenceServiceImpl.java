package com.ssafy.api.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.repository.ConferenceRepositorySupport;

/**
 *	컨퍼런스(화상 회의 방) 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("conferenceService")
public class ConferenceServiceImpl implements ConferenceService {
	@Autowired
	ConferenceRepositorySupport conferenceRepositorySupport;

	@Override
	public List<Conference> searchConferences(String title, Long categoryId, String sort) {
		return conferenceRepositorySupport.searchConferences(title, categoryId, sort);
	}

	@Override
	public Conference getConferenceById(Long id) {
		return conferenceRepositorySupport.findConferenceById(id).orElse(null);
	}
}
