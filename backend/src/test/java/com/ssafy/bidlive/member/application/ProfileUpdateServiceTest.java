package com.ssafy.bidlive.member.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.ssafy.bidlive.member.application.port.out.NicknameProhibitedWordSource;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.domain.ProfileUpdateErrorCode;
import com.ssafy.bidlive.member.domain.Term;
import com.ssafy.bidlive.member.domain.TermCode;
import com.ssafy.bidlive.member.domain.TermsPurpose;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** 프로필 저장 검증과 필수 약관 기반 온보딩 상태 계산을 검증한다. */
@ExtendWith(MockitoExtension.class)
class ProfileUpdateServiceTest {

	private static final Instant NOW = Instant.parse("2026-07-28T06:00:00Z");

	@Mock
	private MemberPersistence memberPersistence;

	@Mock
	private NicknameProhibitedWordSource prohibitedWordSource;

	@Mock
	private TermsQueryPersistence termsQueryPersistence;

	@Mock
	private Member member;

	private ProfileUpdateService service;

	@BeforeEach
	void setUp() {
		service = new ProfileUpdateService(
			memberPersistence,
			prohibitedWordSource,
			termsQueryPersistence,
			Clock.fixed(NOW, ZoneOffset.UTC)
		);
	}

	@Test
	void rejectsEmptyUpdateRequest() {
		assertError(
			() -> service.update(25L, null),
			ProfileUpdateErrorCode.EMPTY_UPDATE_REQUEST
		);
		assertError(
			() -> service.update(25L, new ProfileUpdateCommand(null)),
			ProfileUpdateErrorCode.EMPTY_UPDATE_REQUEST
		);
	}

	@Test
	void rejectsInvalidFormatAndProhibitedWordBeforeMemberLookup() {
		assertError(
			() -> service.update(25L, new ProfileUpdateCommand("닉 네임")),
			ProfileUpdateErrorCode.INVALID_NICKNAME
		);

		when(prohibitedWordSource.getActiveWords()).thenReturn(Set.of("admin"));
		assertError(
			() -> service.update(25L, new ProfileUpdateCommand("BestAdmin1")),
			ProfileUpdateErrorCode.INVALID_NICKNAME
		);
		verify(memberPersistence, never()).findByIdForUpdate(25L);
	}

	@Test
	void rejectsMissingMemberAndDuplicateNickname() {
		when(prohibitedWordSource.getActiveWords()).thenReturn(Set.of());
		when(memberPersistence.findByIdForUpdate(25L)).thenReturn(Optional.empty());
		assertError(
			() -> service.update(25L, new ProfileUpdateCommand("희원25")),
			ProfileUpdateErrorCode.MEMBER_NOT_FOUND
		);

		when(memberPersistence.findByIdForUpdate(25L))
			.thenReturn(Optional.of(member));
		when(memberPersistence.existsByNormalizedNicknameAndIdNot("heewon", 25L))
			.thenReturn(true);
		assertError(
			() -> service.update(25L, new ProfileUpdateCommand("HeeWon")),
			ProfileUpdateErrorCode.NICKNAME_ALREADY_EXISTS
		);
	}

	@Test
	void keepsOnboardingRequiredWhenRequiredTermsAreNotAgreed() {
		Term requiredTerm = requiredTerm(1L, TermCode.SERVICE_TERMS);
		stubSuccessfulSave("새닉네임", "새닉네임", requiredTerm);
		when(termsQueryPersistence.findAgreementStatuses(25L, List.of(1L)))
			.thenReturn(Map.of());

		ProfileUpdateResult result = service.update(
			25L,
			new ProfileUpdateCommand("  새닉네임  ")
		);

		assertThat(result.memberId()).isEqualTo(25L);
		assertThat(result.nickname()).isEqualTo("새닉네임");
		assertThat(result.onboardingRequired()).isTrue();
		assertThat(result.updatedAt()).isEqualTo(NOW);
		verify(member).changeNickname("새닉네임");
	}

	@Test
	void completesOnboardingWhenNicknameAndRequiredTermsAreReady() {
		Term serviceTerm = requiredTerm(1L, TermCode.SERVICE_TERMS);
		Term privacyTerm = requiredTerm(2L, TermCode.PRIVACY_POLICY);
		stubSuccessfulSave("HeeWon", "HeeWon", serviceTerm, privacyTerm);
		when(termsQueryPersistence.findAgreementStatuses(25L, List.of(1L, 2L)))
			.thenReturn(Map.of(1L, true, 2L, true));

		ProfileUpdateResult result = service.update(
			25L,
			new ProfileUpdateCommand("HeeWon")
		);

		assertThat(result.onboardingRequired()).isFalse();
		verify(memberPersistence)
			.existsByNormalizedNicknameAndIdNot("heewon", 25L);
	}

	private void stubSuccessfulSave(
		String requestedNickname,
		String savedNickname,
		Term... activeTerms
	) {
		when(prohibitedWordSource.getActiveWords()).thenReturn(Set.of());
		when(memberPersistence.findByIdForUpdate(25L))
			.thenReturn(Optional.of(member));
		when(memberPersistence.existsByNormalizedNicknameAndIdNot(
			requestedNickname.toLowerCase(),
			25L
		)).thenReturn(false);
		when(memberPersistence.saveProfile(member)).thenReturn(member);
		when(member.getId()).thenReturn(25L);
		when(member.getNickname()).thenReturn(savedNickname);
		when(member.getUpdatedAt()).thenReturn(NOW);
		when(termsQueryPersistence.findActiveTerms(TermsPurpose.ONBOARDING, NOW))
			.thenReturn(List.of(activeTerms));
	}

	private Term requiredTerm(Long id, TermCode code) {
		Term term = Term.create(
			TermsPurpose.ONBOARDING,
			code,
			code.name(),
			"content",
			"1.0",
			true,
			id.intValue(),
			NOW.minusSeconds(60),
			null
		);
		ReflectionTestUtils.setField(term, "id", id);
		return term;
	}

	private void assertError(
		org.assertj.core.api.ThrowableAssert.ThrowingCallable callable,
		ProfileUpdateErrorCode expected
	) {
		assertThatThrownBy(callable)
			.isInstanceOfSatisfying(
				ProfileUpdateException.class,
				exception -> assertThat(exception.getErrorCode())
					.isEqualTo(expected)
			);
	}
}
