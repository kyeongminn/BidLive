package com.ssafy.bidlive.wallet.application;

/** 회원 전역 TRADE 지갑을 실시간 저장소에 최초 적재하는 Port다. */
public interface TradeWalletRealtimeState {

	boolean isInitialized(Long memberId);

	void initializeIfAbsent(
		Long memberId,
		long availableBalance,
		long heldBalance
	);
}
