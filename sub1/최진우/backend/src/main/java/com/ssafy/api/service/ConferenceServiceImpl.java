package com.ssafy.api.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssafy.common.exception.handler.NotFoundException;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceCategory;
import com.ssafy.db.repository.ConferenceCategoryRepository;
import com.ssafy.db.repository.ConferenceRepositorySupport;

/**
 * 회의방 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("conferenceService")
public class ConferenceServiceImpl implements ConferenceService {
	@Autowired
	ConferenceRepositorySupport conferenceRepositorySupport;

	@Autowired
	ConferenceCategoryRepository conferenceCategoryRepository;

	@Override
	@Transactional(readOnly = true)
	public List<Conference> getConferences(String keyword, Long categoryId, String sort, int page, int size) {
		// page 는 1-base 로 전달받는다. size 가 0 이하이면 페이징 없이 전체 조회.
		int safeSize = Math.max(size, 0);
		int safePage = Math.max(page, 1);
		int offset = (safePage - 1) * safeSize;
		return conferenceRepositorySupport.findConferences(keyword, categoryId, sort, offset, safeSize);
	}

	@Override
	@Transactional(readOnly = true)
	public long countConferences(String keyword, Long categoryId) {
		return conferenceRepositorySupport.countConferences(keyword, categoryId);
	}

	@Override
	@Transactional(readOnly = true)
	public Conference getConferenceById(Long conferenceId) {
		return conferenceRepositorySupport.findConferenceById(conferenceId)
				.orElseThrow(() -> new NotFoundException("존재하지 않는 회의방입니다."));
	}

	@Override
	@Transactional(readOnly = true)
	public List<ConferenceCategory> getConferenceCategories() {
		return conferenceCategoryRepository.findAll();
	}
}
