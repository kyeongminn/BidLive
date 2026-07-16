package com.ssafy.api.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.ssafy.db.entity.ConferenceCategory;
import com.ssafy.db.repository.ConferenceCategoryRepositorySupport;

/**
 *	컨퍼런스 종류(카테고리) 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("conferenceCategoryService")
public class ConferenceCategoryServiceImpl implements ConferenceCategoryService {
	@Autowired
	ConferenceCategoryRepositorySupport conferenceCategoryRepositorySupport;

	@Override
	public List<ConferenceCategory> getAllCategories() {
		return conferenceCategoryRepositorySupport.findAllCategories();
	}
}
