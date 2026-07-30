package com.ssafy.bidlive.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.ssafy.bidlive.auction.domain.AuctionResultErrorCode;
import com.ssafy.bidlive.auction.domain.AuctionResultViewerRole;
import com.ssafy.bidlive.auction.domain.PredictionErrorBand;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * 결과 조회의 역할 판정·마스킹·정산 계산을 검증한다.
 *
 * <p>여기서 잡는 것들은 전부 <b>화면이 멀쩡해 보이는 실패</b>다 — 남의 닉네임이 원문으로 새거나,
 * 비크리인데 해제액이 0으로 나오거나, 유찰인데 미적중으로 표시되는 것들이다.
 */
class AuctionResultQueryServiceTest {

	private static final long AUCTION_ID = 100L;
	private static final long SELLER_ID = 25L;
	private static final long WINNER_ID = 7L;
	private static final long LOSER_ID = 8L;
	private static final long PREDICTOR_ID = 9L;

	private AuctionResultQueryPersistence persistence;
	private AuctionResultQueryService service;

	@BeforeEach
	void setUp() {
		persistence = mock(AuctionResultQueryPersistence.class);
		service = new AuctionResultQueryService(persistence);
		when(persistence.findBids(anyLong())).thenReturn(List.of());
		when(persistence.findPredictionBands(anyLong())).thenReturn(List.of());
		when(persistence.findMyBid(anyLong(), anyLong())).thenReturn(Optional.empty());
		when(persistence.findMyPrediction(anyLong(), anyLong())).thenReturn(Optional.empty());
	}

	private void givenSold() {
		when(persistence.findHeader(AUCTION_ID)).thenReturn(Optional.of(new AuctionResultHeaderRow(
			AUCTION_ID, SELLER_ID, "SOLD", "SOLD", 74_000L, 501L, "김판매"
		)));
	}

	private void givenNoSale(String reason) {
		when(persistence.findHeader(AUCTION_ID)).thenReturn(Optional.of(new AuctionResultHeaderRow(
			AUCTION_ID, SELLER_ID, "NO_SALE", reason, null, null, null
		)));
	}

	@Test
	void 방이_없으면_404다() {
		when(persistence.findHeader(AUCTION_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.getResult(AUCTION_ID, null))
			.isInstanceOf(AuctionResultQueryException.class)
			.extracting(exception -> ((AuctionResultQueryException) exception).getErrorCode())
			.isEqualTo(AuctionResultErrorCode.AUCTION_NOT_FOUND);
	}

	@Test
	void 정산_전에는_409다() {
		// 방은 있는데 auction_result가 아직 없다 — 집계 엔진이 붙기 전의 정상 상태다
		when(persistence.findHeader(AUCTION_ID)).thenReturn(Optional.of(new AuctionResultHeaderRow(
			AUCTION_ID, SELLER_ID, null, null, null, null, null
		)));

		assertThatThrownBy(() -> service.getResult(AUCTION_ID, PREDICTOR_ID))
			.isInstanceOf(AuctionResultQueryException.class)
			.extracting(exception -> ((AuctionResultQueryException) exception).getErrorCode())
			.isEqualTo(AuctionResultErrorCode.PREDICTION_RESULT_NOT_AVAILABLE);
	}

	@Test
	void 비공개_방은_정산_여부를_알려주지_않고_404다() {
		// 비공개 방은 헤더 조회에서 아예 안 잡힌다. 409를 먼저 판정하면 "그 방은 있다"가 새어 나간다
		when(persistence.findHeader(AUCTION_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.getResult(AUCTION_ID, SELLER_ID))
			.extracting(exception -> ((AuctionResultQueryException) exception).getErrorCode())
			.isEqualTo(AuctionResultErrorCode.AUCTION_NOT_FOUND);
	}

	@Test
	void 비로그인은_관전자이고_개인_정산이_비어_있다() {
		givenSold();

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, null);

		assertThat(result.viewerRole()).isEqualTo(AuctionResultViewerRole.SPECTATOR);
		assertThat(result.myBidSettlement()).isNull();
		assertThat(result.myPredictionSettlement()).isNull();
	}

	@Test
	void 판매자는_참여자보다_먼저_판정된다() {
		givenSold();

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, SELLER_ID);

		assertThat(result.viewerRole()).isEqualTo(AuctionResultViewerRole.SELLER);
	}

	@Test
	void 낙찰자는_결제액이_2등가고_차액이_풀린다() {
		// 비크리의 핵심이다. 제출가로 결제하게 만들면 그냥 최고가 경매가 된다
		givenSold();
		when(persistence.findMyBid(AUCTION_ID, WINNER_ID))
			.thenReturn(Optional.of(new MyBidRow(900L, 82_000L, true)));

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, WINNER_ID);

		assertThat(result.viewerRole()).isEqualTo(AuctionResultViewerRole.WINNING_BIDDER);
		assertThat(result.myBidSettlement())
			.isEqualTo(new BidSettlement("WON", 82_000L, 74_000L, 8_000L));
		// 본인이 낙찰자면 라벨을 마스킹하지 않는다
		assertThat(result.winnerLabel()).isEqualTo("나");
	}

	@Test
	void 미낙찰자는_제출가_전액이_풀린다() {
		givenSold();
		when(persistence.findMyBid(AUCTION_ID, LOSER_ID))
			.thenReturn(Optional.of(new MyBidRow(901L, 70_000L, false)));

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, LOSER_ID);

		assertThat(result.viewerRole()).isEqualTo(AuctionResultViewerRole.LOSING_BIDDER);
		assertThat(result.myBidSettlement())
			.isEqualTo(new BidSettlement("LOST", 70_000L, null, 70_000L));
		// 남의 낙찰자 이름은 마스킹된다
		assertThat(result.winnerLabel()).isEqualTo("김**");
	}

	@Test
	void 예측자는_오차율로_밴드를_받는다() {
		givenSold();
		when(persistence.findMyPrediction(AUCTION_ID, PREDICTOR_ID)).thenReturn(Optional.of(
			new MyPredictionRow(701L, 74_500L, 300L, "COMPLETED", new BigDecimal("0.0068"), 1_500L)
		));

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, PREDICTOR_ID);

		assertThat(result.viewerRole()).isEqualTo(AuctionResultViewerRole.PREDICTOR);
		PredictionSettlement settlement = result.myPredictionSettlement();
		assertThat(settlement.result()).isEqualTo("HIT");
		assertThat(settlement.errorBand()).isEqualTo(PredictionErrorBand.WITHIN_1);
		assertThat(settlement.multiplier()).isEqualTo(5);
		// payoutAmount는 원금 포함이다(PRED-03) — 화면이 스테이크를 또 더하면 안 된다
		assertThat(settlement.payoutAmount()).isEqualTo(1_500L);
	}

	@Test
	void 오차율이_5퍼센트를_넘으면_미적중이다() {
		givenSold();
		when(persistence.findMyPrediction(AUCTION_ID, PREDICTOR_ID)).thenReturn(Optional.of(
			new MyPredictionRow(702L, 90_000L, 300L, "COMPLETED", new BigDecimal("0.2162"), 0L)
		));

		PredictionSettlement settlement =
			service.getResult(AUCTION_ID, PREDICTOR_ID).myPredictionSettlement();

		assertThat(settlement.result()).isEqualTo("MISS");
		assertThat(settlement.errorBand()).isEqualTo(PredictionErrorBand.MISS);
		assertThat(settlement.multiplier()).isZero();
	}

	@Test
	void 밴드_경계값은_이하로_판정한다() {
		// 1%가 WITHIN_1인지 WITHIN_3인지가 배당을 5배와 3배로 가른다
		assertThat(PredictionErrorBand.of(new BigDecimal("0.01"))).isEqualTo(PredictionErrorBand.WITHIN_1);
		assertThat(PredictionErrorBand.of(new BigDecimal("0.03"))).isEqualTo(PredictionErrorBand.WITHIN_3);
		assertThat(PredictionErrorBand.of(new BigDecimal("0.05"))).isEqualTo(PredictionErrorBand.WITHIN_5);
		assertThat(PredictionErrorBand.of(new BigDecimal("0.050001"))).isEqualTo(PredictionErrorBand.MISS);
		// 유찰 환불 행은 오차율이 없다 — MISS로 떨어뜨리면 "틀렸다"가 된다
		assertThat(PredictionErrorBand.of(null)).isNull();
	}

	@Test
	void 유찰이면_예측은_적중_여부가_아니라_환불이다() {
		// 유찰인데 MISS로 표시하면 "틀려서 잃었다"로 읽힌다 — 실제로는 전액 돌려받는다
		givenNoSale("HOST_LEFT");
		when(persistence.findMyPrediction(AUCTION_ID, PREDICTOR_ID)).thenReturn(Optional.of(
			new MyPredictionRow(703L, 74_000L, 300L, null, null, null)
		));

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, PREDICTOR_ID);

		assertThat(result.sold()).isFalse();
		assertThat(result.resultType()).isEqualTo("HOST_LEFT");
		PredictionSettlement settlement = result.myPredictionSettlement();
		assertThat(settlement.result()).isEqualTo("REFUNDED");
		assertThat(settlement.refundAmount()).isEqualTo(300L);
		assertThat(settlement.errorBand()).isNull();
	}

	@Test
	void 유찰이면_입찰_홀드도_전액_해제된다() {
		givenNoSale("FORCED");
		when(persistence.findMyBid(AUCTION_ID, LOSER_ID))
			.thenReturn(Optional.of(new MyBidRow(902L, 50_000L, false)));

		AuctionResultQueryResult result = service.getResult(AUCTION_ID, LOSER_ID);

		assertThat(result.myBidSettlement())
			.isEqualTo(new BidSettlement("LOST", 50_000L, null, 50_000L));
		// 유찰에는 낙찰가·입찰 내역·밴드가 없다
		assertThat(result.finalPrice()).isNull();
		assertThat(result.bids()).isEmpty();
		assertThat(result.predictionBands()).isEmpty();
	}

	@Test
	void 판매자에게만_재등록_가능_플래그가_참이다() {
		givenNoSale("NO_BID");

		assertThat(service.getResult(AUCTION_ID, SELLER_ID).canRelist()).isTrue();
		assertThat(service.getResult(AUCTION_ID, PREDICTOR_ID).canRelist()).isFalse();
	}

	@Test
	void 입찰_내역은_본인만_나로_나머지는_마스킹된다() {
		// 비크리 비공개 원칙(규칙 6) — 종료 후에만, 그것도 마스킹해서 공개한다
		givenSold();
		when(persistence.findBids(AUCTION_ID)).thenReturn(List.of(
			new MaskedBidRow(WINNER_ID, "김판매", 82_000L, Instant.parse("2026-07-21T11:10:00Z")),
			new MaskedBidRow(LOSER_ID, "박구매", 74_000L, Instant.parse("2026-07-21T11:08:00Z"))
		));
		when(persistence.findMyBid(AUCTION_ID, LOSER_ID))
			.thenReturn(Optional.of(new MyBidRow(901L, 74_000L, false)));

		List<MaskedBidEntry> bids = service.getResult(AUCTION_ID, LOSER_ID).bids();

		assertThat(bids).extracting(MaskedBidEntry::bidderLabel).containsExactly("김**", "나");
	}

	@Test
	void 비로그인_조회에는_본인_행이_없다() {
		givenSold();
		when(persistence.findBids(AUCTION_ID)).thenReturn(List.of(
			new MaskedBidRow(WINNER_ID, "김판매", 82_000L, Instant.parse("2026-07-21T11:10:00Z"))
		));

		List<MaskedBidEntry> bids = service.getResult(AUCTION_ID, null).bids();

		assertThat(bids).extracting(MaskedBidEntry::bidderLabel).containsExactly("김**");
	}
}
