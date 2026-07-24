package com.ssafy.bidlive.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import com.ssafy.bidlive.auth.domain.SocialProvider;
import com.ssafy.bidlive.auth.infrastructure.persistence.SocialAccountRepository;
import com.ssafy.bidlive.member.infrastructure.persistence.MemberRepository;
import com.ssafy.bidlive.wallet.domain.Wallet;
import com.ssafy.bidlive.wallet.domain.WalletType;
import com.ssafy.bidlive.wallet.infrastructure.persistence.WalletRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

@SpringBootTest
@Transactional
class OAuthMemberProvisioningServiceIntegrationTest {

	@Autowired
	private OAuthMemberProvisioningService service;

	@Autowired
	private MemberRepository memberRepository;

	@Autowired
	private SocialAccountRepository socialAccountRepository;

	@Autowired
	private WalletRepository walletRepository;

	@Test
	void createsMemberSocialAccountAndTwoWalletsInOneLogin() {
		OAuthMemberProvisioningService.OAuthMemberResult result =
			service.findOrCreate(SocialProvider.KAKAO, "kakao-user-100");

		assertThat(result.newMember()).isTrue();
		assertThat(memberRepository.count()).isEqualTo(1);
		assertThat(socialAccountRepository.count()).isEqualTo(1);

		List<Wallet> wallets = walletRepository.findAllByMemberId(result.memberId());
		assertThat(wallets)
			.extracting(Wallet::getWalletType)
			.containsExactlyInAnyOrder(WalletType.TRADE, WalletType.BETTING);
	}

	@Test
	void reusesExistingMemberForSameProviderUserId() {
		OAuthMemberProvisioningService.OAuthMemberResult first =
			service.findOrCreate(SocialProvider.KAKAO, "kakao-user-200");
		OAuthMemberProvisioningService.OAuthMemberResult second =
			service.findOrCreate(SocialProvider.KAKAO, "kakao-user-200");

		assertThat(first.newMember()).isTrue();
		assertThat(second.newMember()).isFalse();
		assertThat(second.memberId()).isEqualTo(first.memberId());
		assertThat(memberRepository.count()).isEqualTo(1);
		assertThat(socialAccountRepository.count()).isEqualTo(1);
		assertThat(walletRepository.count()).isEqualTo(2);
	}

	@Test
	@Transactional(propagation = Propagation.NOT_SUPPORTED)
	void rollsBackMemberAndWalletsWhenSocialAccountCreationFails() {
		String invalidProviderUserId = "x".repeat(300);

		assertThatThrownBy(
			() -> service.findOrCreate(SocialProvider.KAKAO, invalidProviderUserId)
		).isInstanceOf(OAuthMemberProvisioningException.class);

		assertThat(memberRepository.count()).isZero();
		assertThat(socialAccountRepository.count()).isZero();
		assertThat(walletRepository.count()).isZero();
	}
}
