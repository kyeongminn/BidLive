package com.ssafy.bidlive.auth.application;

import java.util.List;

import com.ssafy.bidlive.auth.domain.SocialAccount;
import com.ssafy.bidlive.auth.domain.SocialProvider;
import com.ssafy.bidlive.auth.infrastructure.persistence.SocialAccountRepository;
import com.ssafy.bidlive.member.domain.Member;
import com.ssafy.bidlive.member.infrastructure.persistence.MemberRepository;
import com.ssafy.bidlive.wallet.domain.Wallet;
import com.ssafy.bidlive.wallet.domain.WalletType;
import com.ssafy.bidlive.wallet.infrastructure.persistence.WalletRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OAuthMemberProvisioningService {

	private final SocialAccountRepository socialAccountRepository;
	private final MemberRepository memberRepository;
	private final WalletRepository walletRepository;

	public OAuthMemberProvisioningService(
		SocialAccountRepository socialAccountRepository,
		MemberRepository memberRepository,
		WalletRepository walletRepository
	) {
		this.socialAccountRepository = socialAccountRepository;
		this.memberRepository = memberRepository;
		this.walletRepository = walletRepository;
	}

	@Transactional
	public OAuthMemberResult findOrCreate(
		SocialProvider provider,
		String providerUserId
	) {
		return socialAccountRepository.findByProviderAndProviderUserId(provider, providerUserId)
			.map(SocialAccount::getMember)
			.map(member -> new OAuthMemberResult(member.getId(), false))
			.orElseGet(() -> createMember(provider, providerUserId));
	}

	private OAuthMemberResult createMember(
		SocialProvider provider,
		String providerUserId
	) {
		try {
			Member member = memberRepository.save(Member.createOAuthMember());
			socialAccountRepository.save(SocialAccount.connect(member, provider, providerUserId));
			walletRepository.saveAll(List.of(
				Wallet.empty(member, WalletType.TRADE),
				Wallet.empty(member, WalletType.BETTING)
			));

			// Flush inside the transaction so unique-constraint failures can be mapped
			// before the OAuth success handler creates a login code.
			walletRepository.flush();
			return new OAuthMemberResult(member.getId(), true);
		} catch (DataIntegrityViolationException exception) {
			throw OAuthMemberProvisioningException.socialAccountConflict(exception);
		} catch (RuntimeException exception) {
			throw OAuthMemberProvisioningException.memberCreationFailed(exception);
		}
	}

	public record OAuthMemberResult(Long memberId, boolean newMember) {
	}
}
