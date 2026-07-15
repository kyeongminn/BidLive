package com.ssafy.api.service;

import java.util.List;

import com.ssafy.db.entity.ConferenceHistory;

/**
 * 지난 회의 이력 관련 비즈니스 로직 처리를 위한 서비스 인터페이스 정의.
 */
public interface HistoryService {
	List<ConferenceHistory> getHistoriesByUserId(Long userId);
}
