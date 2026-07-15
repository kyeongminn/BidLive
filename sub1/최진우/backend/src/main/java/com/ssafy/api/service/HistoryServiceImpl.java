package com.ssafy.api.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.repository.ConferenceHistoryRepository;

/**
 * 지난 회의 이력 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("historyService")
public class HistoryServiceImpl implements HistoryService {
	@Autowired
	ConferenceHistoryRepository conferenceHistoryRepository;

	@Override
	@Transactional(readOnly = true)
	public List<ConferenceHistory> getHistoriesByUserId(Long userId) {
		List<ConferenceHistory> histories = conferenceHistoryRepository.findByUser_IdOrderByJoinedAtDesc(userId);
		// 응답 DTO 변환 시점에 지연 로딩이 끊기지 않도록 트랜잭션 안에서 미리 초기화한다.
		histories.forEach(history -> {
			if (history.getConference() != null && history.getConference().getCategory() != null) {
				history.getConference().getCategory().getName();
			}
		});
		return histories;
	}
}
