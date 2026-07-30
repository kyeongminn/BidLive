package com.ssafy.bidlive.report.application;

import java.time.Instant;
import java.util.Optional;

/** 경매 신고 접수 영속성 계약이다. */
public interface AuctionReportPersistence {

	Optional<AuctionReportTarget> findReportTarget(long auctionId);

	/** 같은 회원이 같은 경매에 이미 접수한 신고가 있는지 본다. */
	boolean existsReport(long auctionId, long reporterMemberId);

	/**
	 * 신고를 접수한다.
	 *
	 * @return 접수된 신고 ID와 시각
	 */
	AuctionReportResult save(long auctionId, long reporterMemberId, AuctionReportCommand command,
		Instant receivedAt);
}
