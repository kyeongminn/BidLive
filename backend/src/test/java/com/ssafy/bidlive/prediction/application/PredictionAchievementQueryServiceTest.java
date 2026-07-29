package com.ssafy.bidlive.prediction.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import com.ssafy.bidlive.member.application.MemberPersistence;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.prediction.domain.PredictionAchievementErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** 예측 성과 조회 전 인증 회원의 존재 여부를 검증한다. */
@ExtendWith(MockitoExtension.class)
class PredictionAchievementQueryServiceTest {

	@Mock
	private MemberPersistence memberPersistence;

	private PredictionAchievementQueryService service;

	@BeforeEach
	void setUp() {
		service = new PredictionAchievementQueryService(memberPersistence);
	}

	@Test
	void acceptsExistingMember() {
		when(memberPersistence.findById(25L))
			.thenReturn(Optional.of(mock(Member.class)));

		service.validateMemberExists(25L);

		verify(memberPersistence).findById(25L);
	}

	@Test
	void rejectsMissingMember() {
		when(memberPersistence.findById(999L)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.validateMemberExists(999L))
			.isInstanceOfSatisfying(
				PredictionAchievementException.class,
				exception -> org.assertj.core.api.Assertions.assertThat(
					exception.getErrorCode()
				).isEqualTo(PredictionAchievementErrorCode.MEMBER_NOT_FOUND)
			);
	}

	@Test
	void rejectsNullMemberIdWithoutQueryingPersistence() {
		assertThatThrownBy(() -> service.validateMemberExists(null))
			.isInstanceOfSatisfying(
				PredictionAchievementException.class,
				exception -> org.assertj.core.api.Assertions.assertThat(
					exception.getErrorCode()
				).isEqualTo(PredictionAchievementErrorCode.MEMBER_NOT_FOUND)
			);
	}
}
