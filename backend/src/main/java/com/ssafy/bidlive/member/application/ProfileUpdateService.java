package com.ssafy.bidlive.member.application;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.ssafy.bidlive.member.application.port.out.NicknameProhibitedWordSource;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.domain.NicknamePolicy;
import com.ssafy.bidlive.member.domain.ProfileUpdateErrorCode;
import com.ssafy.bidlive.member.domain.Term;
import com.ssafy.bidlive.member.domain.TermCode;
import com.ssafy.bidlive.member.domain.TermsPurpose;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 인증 회원의 닉네임을 저장하고 최신 필수 약관을 포함한 온보딩 상태를 계산한다. */
@Service
public class ProfileUpdateService {

	private final MemberPersistence memberPersistence;
	private final NicknameProhibitedWordSource prohibitedWordSource;
	private final TermsQueryPersistence termsQueryPersistence;
	private final Clock clock;

	@Autowired
	public ProfileUpdateService(
		MemberPersistence memberPersistence,
		NicknameProhibitedWordSource prohibitedWordSource,
		TermsQueryPersistence termsQueryPersistence
	) {
		this(
			memberPersistence,
			prohibitedWordSource,
			termsQueryPersistence,
			Clock.systemUTC()
		);
	}

	ProfileUpdateService(
		MemberPersistence memberPersistence,
		NicknameProhibitedWordSource prohibitedWordSource,
		TermsQueryPersistence termsQueryPersistence,
		Clock clock
	) {
		this.memberPersistence = memberPersistence;
		this.prohibitedWordSource = prohibitedWordSource;
		this.termsQueryPersistence = termsQueryPersistence;
		this.clock = clock;
	}

	@Transactional
	public ProfileUpdateResult update(Long memberId, ProfileUpdateCommand command) {
		validateMemberId(memberId);
		if (command == null || command.nickname() == null) {
			throw error(ProfileUpdateErrorCode.EMPTY_UPDATE_REQUEST);
		}

		String nickname = NicknamePolicy.normalize(command.nickname());
		validateNickname(nickname);

		Member member = memberPersistence.findByIdForUpdate(memberId)
			.orElseThrow(() -> error(ProfileUpdateErrorCode.MEMBER_NOT_FOUND));
		String normalizedNickname = NicknamePolicy.normalizedKey(nickname);
		if (memberPersistence.existsByNormalizedNicknameAndIdNot(
			normalizedNickname,
			memberId
		)) {
			throw error(ProfileUpdateErrorCode.NICKNAME_ALREADY_EXISTS);
		}

		member.changeNickname(nickname);
		Member savedMember = memberPersistence.saveProfile(member);
		boolean onboardingRequired = onboardingRequired(savedMember);

		return new ProfileUpdateResult(
			savedMember.getId(),
			savedMember.getNickname(),
			onboardingRequired,
			savedMember.getUpdatedAt()
		);
	}

	private void validateMemberId(Long memberId) {
		if (memberId == null || memberId <= 0) {
			throw error(ProfileUpdateErrorCode.UNAUTHORIZED);
		}
	}

	private void validateNickname(String nickname) {
		if (!NicknamePolicy.isValidFormat(nickname)
			|| NicknamePolicy.containsProhibitedWord(
				nickname,
				prohibitedWordSource.getActiveWords()
			)) {
			throw error(ProfileUpdateErrorCode.INVALID_NICKNAME);
		}
	}

	private boolean onboardingRequired(Member member) {
		Instant now = clock.instant();
		List<Term> latestTerms = latestTerms(
			termsQueryPersistence.findActiveTerms(TermsPurpose.ONBOARDING, now)
		);
		List<Long> requiredTermIds = latestTerms.stream()
			.filter(Term::isRequired)
			.map(Term::getId)
			.toList();
		Map<Long, Boolean> agreementStatuses =
			termsQueryPersistence.findAgreementStatuses(
				member.getId(),
				requiredTermIds
			);

		boolean allRequiredTermsAgreed = requiredTermIds.stream()
			.allMatch(termId -> agreementStatuses.getOrDefault(termId, false));
		return member.getNickname() == null
			|| member.getNickname().isBlank()
			|| !allRequiredTermsAgreed;
	}

	private List<Term> latestTerms(List<Term> activeTerms) {
		Map<TermCode, Term> latestByCode = new LinkedHashMap<>();
		activeTerms.forEach(term -> latestByCode.putIfAbsent(term.getCode(), term));
		return List.copyOf(latestByCode.values());
	}

	private ProfileUpdateException error(ProfileUpdateErrorCode errorCode) {
		return new ProfileUpdateException(errorCode);
	}
}
