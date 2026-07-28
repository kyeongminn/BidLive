package com.ssafy.bidlive.wallet.application;

import java.util.List;

import com.ssafy.bidlive.wallet.domain.Wallet;
import com.ssafy.bidlive.wallet.domain.WalletType;
import org.springframework.stereotype.Service;

/** 신규 회원의 거래·베팅 기본 지갑을 초기화한다. */
@Service
public class WalletInitializationService {

	private final WalletPersistence walletPersistence;

	public WalletInitializationService(WalletPersistence walletPersistence) {
		this.walletPersistence = walletPersistence;
	}

	public void initializeFor(Long memberId) {
		walletPersistence.saveAllAndFlush(List.of(
			Wallet.empty(memberId, WalletType.TRADE),
			Wallet.empty(memberId, WalletType.BETTING)
		));
	}
}
