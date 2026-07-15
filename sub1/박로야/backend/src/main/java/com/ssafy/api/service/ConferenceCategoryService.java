package com.ssafy.api.service;

import java.util.List;

import com.ssafy.db.entity.ConferenceCategory;

/**
 *	컨퍼런스 종류(카테고리) 관련 비즈니스 로직 처리를 위한 서비스 인터페이스 정의.
 */
public interface ConferenceCategoryService {
	List<ConferenceCategory> getAllCategories();
}
