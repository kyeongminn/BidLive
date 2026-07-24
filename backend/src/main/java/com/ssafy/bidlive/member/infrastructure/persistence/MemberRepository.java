package com.ssafy.bidlive.member.infrastructure.persistence;

import com.ssafy.bidlive.member.domain.Member;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MemberRepository extends JpaRepository<Member, Long> {
}
