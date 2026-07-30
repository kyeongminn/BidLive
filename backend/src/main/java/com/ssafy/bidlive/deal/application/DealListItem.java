package com.ssafy.bidlive.deal.application;

import java.time.Instant;

import com.ssafy.bidlive.deal.domain.DealRole;
import com.ssafy.bidlive.deal.domain.DealStatus;

/**
 * 거래 목록 한 줄.
 *
 * <p>{@code counterpartyNickname}은 <b>마스킹된 값</b>이다 — 상대방 원문 닉네임을 화면까지
 * 보내면 개발자 도구로 걷어낼 수 있다(AGENTS.md 규칙 6).
 *
 * <p>{@code settledAt}은 완료된 거래에만 있다. 진행 중이면 null이다.
 */
public record DealListItem(
	long dealId,
	long auctionId,
	DealRole role,
	String productName,
	String thumbnailUrl,
	long finalPrice,
	DealStatus status,
	String counterpartyNickname,
	Instant settledAt,
	Instant sortedAt
) {
}
