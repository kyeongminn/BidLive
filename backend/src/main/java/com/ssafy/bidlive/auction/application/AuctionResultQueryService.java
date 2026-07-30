package com.ssafy.bidlive.auction.application;

import static com.ssafy.bidlive.auction.domain.AuctionResultErrorCode.AUCTION_NOT_FOUND;
import static com.ssafy.bidlive.auction.domain.AuctionResultErrorCode.PREDICTION_RESULT_NOT_AVAILABLE;

import java.util.List;
import java.util.Optional;

import com.ssafy.bidlive.auction.domain.AuctionResultViewerRole;
import com.ssafy.bidlive.auction.domain.PredictionErrorBand;
import com.ssafy.bidlive.auction.domain.SellerNicknameMask;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * DEAL-06·DEAL-08 경매 결과 조회.
 *
 * <p><b>판정 순서가 곧 정보 노출 정책이다.</b> 방을 못 찾으면 404(비공개 방도 여기로 떨어진다),
 * 방은 있는데 정산이 안 끝났으면 409다. 순서를 뒤집으면 "없는 방"과 "아직 안 끝난 방"이 구분돼
 * 비공개 방의 존재가 새어 나간다.
 *
 * <p>마스킹은 전부 여기서 한다 — 화면이 원문을 받아 가리는 구조면 개발자 도구로 걷어낼 수 있다
 * (AGENTS.md 규칙 6).
 */
@Service
public class AuctionResultQueryService {

	/** 본인 행에 붙는 라벨. 프론트가 이 값으로 "내 입찰" 강조를 건다 */
	private static final String MY_LABEL = "나";

	private final AuctionResultQueryPersistence persistence;

	public AuctionResultQueryService(AuctionResultQueryPersistence persistence) {
		this.persistence = persistence;
	}

	@Transactional(readOnly = true)
	public AuctionResultQueryResult getResult(long auctionId, Long viewerMemberId) {
		AuctionResultHeaderRow header = persistence.findHeader(auctionId)
			.orElseThrow(() -> new AuctionResultQueryException(AUCTION_NOT_FOUND));
		if (!header.settled()) {
			throw new AuctionResultQueryException(PREDICTION_RESULT_NOT_AVAILABLE);
		}

		Optional<MyBidRow> myBid = viewerMemberId == null
			? Optional.empty()
			: persistence.findMyBid(auctionId, viewerMemberId);
		Optional<MyPredictionRow> myPrediction = viewerMemberId == null
			? Optional.empty()
			: persistence.findMyPrediction(auctionId, viewerMemberId);

		AuctionResultViewerRole role = resolveRole(header, viewerMemberId, myBid, myPrediction);

		if (!header.sold()) {
			return AuctionResultQueryResult.noSale(
				header.auctionId(),
				header.terminationReason(),
				role,
				myBid.map(bid -> BidSettlement.released(bid.amount())).orElse(null),
				myPrediction.map(AuctionResultQueryService::refundedPrediction).orElse(null),
				role == AuctionResultViewerRole.SELLER
			);
		}

		return AuctionResultQueryResult.sold(
			header.auctionId(),
			role,
			winnerLabel(header, role),
			header.finalPrice(),
			myBid.map(bid -> settleBid(bid, header.finalPrice())).orElse(null),
			myPrediction.map(AuctionResultQueryService::settlePrediction).orElse(null),
			maskedBids(auctionId, viewerMemberId),
			persistence.findPredictionBands(auctionId)
		);
	}

	/**
	 * 판매자 → 낙찰자 → 미낙찰자 → 예측자 → 관전자 순으로 확정한다.
	 * 판매자는 참여 자체를 못 하므로 맨 앞이고, 입찰·예측은 배타라 서로를 배제한다(규칙 7).
	 */
	private static AuctionResultViewerRole resolveRole(
		AuctionResultHeaderRow header,
		Long viewerMemberId,
		Optional<MyBidRow> myBid,
		Optional<MyPredictionRow> myPrediction
	) {
		if (viewerMemberId == null) {
			return AuctionResultViewerRole.SPECTATOR;
		}
		if (viewerMemberId == header.sellerMemberId()) {
			return AuctionResultViewerRole.SELLER;
		}
		if (myBid.isPresent()) {
			return myBid.get().winner()
				? AuctionResultViewerRole.WINNING_BIDDER
				: AuctionResultViewerRole.LOSING_BIDDER;
		}
		if (myPrediction.isPresent()) {
			return AuctionResultViewerRole.PREDICTOR;
		}
		return AuctionResultViewerRole.SPECTATOR;
	}

	/** 낙찰자 본인이면 "나", 아니면 마스킹된 닉네임 */
	private static String winnerLabel(AuctionResultHeaderRow header, AuctionResultViewerRole role) {
		if (role == AuctionResultViewerRole.WINNING_BIDDER) {
			return MY_LABEL;
		}
		return SellerNicknameMask.of(header.winnerNickname());
	}

	private List<MaskedBidEntry> maskedBids(long auctionId, Long viewerMemberId) {
		return persistence.findBids(auctionId).stream()
			.map(row -> new MaskedBidEntry(
				viewerMemberId != null && row.memberId() == viewerMemberId
					? MY_LABEL
					: SellerNicknameMask.of(row.nickname()),
				row.amount(),
				row.submittedAt()
			))
			.toList();
	}

	/**
	 * 비크리 — 낙찰자는 제출가가 아니라 <b>2등가</b>를 낸다. 그래서 낙찰자에게도 해제액이 있다
	 * (제출가 − 결제액). 미낙찰자는 제출가 전액이 풀린다.
	 */
	private static BidSettlement settleBid(MyBidRow bid, long finalPrice) {
		if (!bid.winner()) {
			return BidSettlement.released(bid.amount());
		}
		return new BidSettlement("WON", bid.amount(), finalPrice, bid.amount() - finalPrice);
	}

	private static PredictionSettlement settlePrediction(MyPredictionRow row) {
		PredictionErrorBand band = PredictionErrorBand.of(row.errorRate());
		boolean hit = band != null && band != PredictionErrorBand.MISS;
		return new PredictionSettlement(
			row.predictionId(),
			row.predictedPrice(),
			row.stakeAmount(),
			hit ? "HIT" : "MISS",
			band,
			band == null ? null : band.multiplier(),
			row.payoutAmount() == null ? 0L : row.payoutAmount(),
			null
		);
	}

	/** 유찰·강제 종료는 사유와 무관하게 스테이크를 전액 환불한다(명세 「종료 사유」표) */
	private static PredictionSettlement refundedPrediction(MyPredictionRow row) {
		return new PredictionSettlement(
			row.predictionId(),
			row.predictedPrice(),
			row.stakeAmount(),
			"REFUNDED",
			null,
			null,
			null,
			row.stakeAmount()
		);
	}
}
