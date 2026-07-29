package com.ssafy.bidlive.prediction.application;

import com.ssafy.bidlive.member.application.MemberPersistence;
import com.ssafy.bidlive.prediction.domain.PredictionAchievementErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 예측 성과 조회 전에 인증 정보에 해당하는 회원의 존재를 확인한다. */
@Service
public class PredictionAchievementQueryService {

	private final MemberPersistence memberPersistence;

	public PredictionAchievementQueryService(MemberPersistence memberPersistence) {
		this.memberPersistence = memberPersistence;
	}

	@Transactional(readOnly = true)
	public void validateMemberExists(Long memberId) {
		if (memberId == null || memberPersistence.findById(memberId).isEmpty()) {
			throw new PredictionAchievementException(
				PredictionAchievementErrorCode.MEMBER_NOT_FOUND
			);
		}
	}
}
