package com.ssafy.bidlive.auction.application;

/**
 * 결과 헤더 한 행. 방과 {@code auction_result}를 LEFT JOIN한 것이라
 * <b>정산 전에는 {@code resultStatus}가 null</b>이고, 그 자체가 「결과 확정 전」 판정 근거다.
 */
public record AuctionResultHeaderRow(
	long auctionId,
	long sellerMemberId,
	String resultStatus,
	String terminationReason,
	Long finalPrice,
	Long winnerParticipantId,
	String winnerNickname
) {

	public boolean settled() {
		return resultStatus != null;
	}

	public boolean sold() {
		return "SOLD".equals(resultStatus);
	}
}
