package com.ssafy.api.service;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.repository.ConferenceHistoryRepositorySupport;

/**
 *	지난 회의 이력 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("historyService")
public class HistoryServiceImpl implements HistoryService {
	@Autowired
	ConferenceHistoryRepositorySupport conferenceHistoryRepositorySupport;

	@Override
	public List<ConferenceHistory> getHistoriesByUserId(Long userId) {
		return conferenceHistoryRepositorySupport.findHistoriesByUserId(userId).stream()
				.sorted(Comparator.comparing(ConferenceHistory::getInsertedTime,
						Comparator.nullsLast(Comparator.reverseOrder())))
				.collect(Collectors.toList());
	}
}
