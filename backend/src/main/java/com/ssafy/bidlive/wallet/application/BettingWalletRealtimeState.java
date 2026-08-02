package com.ssafy.bidlive.wallet.application;

/** 회원 전역 BETTING 가용 잔액을 실시간 저장소에 최초 적재하는 Port다. */
public interface BettingWalletRealtimeState {

	boolean isInitialized(Long memberId);

	void initializeIfAbsent(Long memberId, long availableBalance);
}
