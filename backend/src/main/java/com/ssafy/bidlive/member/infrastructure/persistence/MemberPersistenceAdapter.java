package com.ssafy.bidlive.member.infrastructure.persistence;

import java.util.Optional;

import com.ssafy.bidlive.member.application.MemberPersistence;
import com.ssafy.bidlive.member.domain.Member;
import org.springframework.stereotype.Repository;

/** MemberPersistence 계약을 Spring Data JPA로 구현한다. */
@Repository
public class MemberPersistenceAdapter implements MemberPersistence {

	private final MemberRepository repository;

	public MemberPersistenceAdapter(MemberRepository repository) {
		this.repository = repository;
	}

	@Override
	public Member save(Member member) {
		return repository.save(member);
	}

	@Override
	public Optional<Member> findById(Long memberId) {
		return repository.findById(memberId);
	}

	@Override
	public Optional<Member> findByIdForUpdate(Long memberId) {
		return repository.findByIdForUpdate(memberId);
	}

	@Override
	public boolean existsByNicknameIgnoreCaseAndIdNot(String nickname, Long memberId) {
		return repository.existsByNicknameIgnoreCaseAndIdNot(nickname, memberId);
	}
}
