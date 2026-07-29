package com.ssafy.bidlive.prediction.api;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ssafy.bidlive.common.security.JwtTokenProvider;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.domain.MemberRole;
import com.ssafy.bidlive.member.infrastructure.persistence.MemberRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** 실제 Security와 JPA를 통해 PRED-04의 인증 및 회원 존재 검증을 확인한다. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PredictionAchievementControllerIntegrationTest {

	private static final String PATH =
		"/api/v1/members/me/prediction-achievements";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtTokenProvider jwtTokenProvider;

	@Autowired
	private MemberRepository memberRepository;

	@Test
	void returnsInitialAchievementForAuthenticatedMemberWithoutSettlements()
		throws Exception {
		Member member = memberRepository.saveAndFlush(Member.createOAuthMember());

		mockMvc.perform(get(PATH)
			.header(HttpHeaders.AUTHORIZATION, bearerAccessToken(member)))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.memberId").value(member.getId()))
			.andExpect(jsonPath("$.predictionCount").value(0))
			.andExpect(jsonPath("$.hitCount").value(0))
			.andExpect(jsonPath("$.hitRate").value(0.0))
			.andExpect(jsonPath("$.totalStakedPoints").value(0))
			.andExpect(jsonPath("$.totalRewardPoints").value(0))
			.andExpect(jsonPath("$.grade.code").value("ORACLE_1"))
			.andExpect(jsonPath("$.grade.name").value("시세 예언자 I"))
			.andExpect(jsonPath("$.grade.score").value(0))
			.andExpect(jsonPath("$.badges").isEmpty());
	}

	@Test
	void rejectsUnauthenticatedRequest() throws Exception {
		mockMvc.perform(get(PATH))
			.andExpect(status().isUnauthorized())
			.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
	}

	@Test
	void rejectsTokenForMissingMember() throws Exception {
		mockMvc.perform(get(PATH)
			.header(HttpHeaders.AUTHORIZATION, bearerAccessToken(999L)))
			.andExpect(status().isNotFound())
			.andExpect(jsonPath("$.code").value("MEMBER_NOT_FOUND"));
	}

	private String bearerAccessToken(Member member) {
		return "Bearer " + jwtTokenProvider.issue(member).accessToken();
	}

	private String bearerAccessToken(Long memberId) {
		Member member = mock(Member.class);
		when(member.getId()).thenReturn(memberId);
		when(member.getRole()).thenReturn(MemberRole.USER);
		return bearerAccessToken(member);
	}
}
