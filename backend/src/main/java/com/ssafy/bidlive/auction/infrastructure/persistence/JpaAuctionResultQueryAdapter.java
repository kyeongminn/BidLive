package com.ssafy.bidlive.auction.infrastructure.persistence;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import com.ssafy.bidlive.auction.application.AuctionResultHeaderRow;
import com.ssafy.bidlive.auction.application.AuctionResultQueryPersistence;
import com.ssafy.bidlive.auction.application.MaskedBidRow;
import com.ssafy.bidlive.auction.application.MyBidRow;
import com.ssafy.bidlive.auction.application.MyPredictionRow;
import com.ssafy.bidlive.auction.application.PredictionBandRow;
import com.ssafy.bidlive.auction.domain.PredictionErrorBand;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Repository;

/**
 * PostgreSQL에서 경매 결과와 참여자별 정산을 읽는다.
 *
 * <p>⚠️ <b>{@code auction_result}에 쓰는 운영 코드는 아직 없다</b> — 비크리 낙찰 집계가
 * 붙기 전까지 이 어댑터의 헤더 조회는 항상 정산 전(결과 없음)으로 나오고,
 * 서비스가 409를 돌려준다. 읽기 계약을 먼저 고정해 두는 것이 이 구현의 목적이다.
 */
@Repository
public class JpaAuctionResultQueryAdapter implements AuctionResultQueryPersistence {

	/**
	 * 비공개·삭제된 방은 아예 안 잡힌다 — 결과 조회에서도 방의 존재를 감춘다.
	 * ({@code JpaAuctionRoomListQueryAdapter}의 {@code PUBLIC_ROOM}과 같은 조건이다.)
	 */
	private static final String SELECT_HEADER = """
		SELECT
			ar.auction_room_id,
			p.seller_member_id,
			res.result_status,
			res.termination_reason,
			res.final_price,
			res.winner_participant_id,
			winner.nickname
		FROM auction_room ar
		JOIN product p ON p.product_id = ar.product_id
		LEFT JOIN auction_result res ON res.auction_room_id = ar.auction_room_id
		LEFT JOIN auction_participant wp
			ON wp.auction_participant_id = res.winner_participant_id
		LEFT JOIN member winner ON winner.member_id = wp.member_id
		WHERE ar.auction_room_id = :auctionId
		  AND ar.visibility = 'PUBLIC'
		  AND ar.deleted_at IS NULL
		""";

	/** 금액 내림차순 — 낙찰가(2등가)가 어느 줄에서 나왔는지 화면에서 보이게 한다 */
	private static final String SELECT_BIDS = """
		SELECT
			m.member_id,
			m.nickname,
			b.amount,
			b.submitted_at
		FROM bid b
		JOIN auction_participant ap ON ap.auction_participant_id = b.auction_participant_id
		JOIN member m ON m.member_id = ap.member_id
		WHERE ap.auction_room_id = :auctionId
		ORDER BY b.amount DESC, b.submitted_at ASC
		""";

	/**
	 * 본인 입찰 <b>한 건</b>. 상향 입찰로 여러 행이 쌓이므로 최신(가장 큰 {@code sequence_no})만 본다 —
	 * 홀드도 그 금액 기준이라 옛 행을 집으면 해제액이 틀린다.
	 */
	private static final String SELECT_MY_BID = """
		SELECT
			b.bid_id,
			b.amount,
			(res.winning_bid_id = b.bid_id)
		FROM bid b
		JOIN auction_participant ap ON ap.auction_participant_id = b.auction_participant_id
		LEFT JOIN auction_result res ON res.auction_room_id = ap.auction_room_id
		WHERE ap.auction_room_id = :auctionId
		  AND ap.member_id = :memberId
		ORDER BY b.sequence_no DESC
		LIMIT 1
		""";

	/** 예측은 방당 1회라({@code prediction.auction_participant_id} UNIQUE) 정렬이 필요 없다 */
	private static final String SELECT_MY_PREDICTION = """
		SELECT
			pr.prediction_id,
			pr.predicted_price,
			pr.stake_amount,
			result.result_status,
			result.error_rate,
			result.payout_amount
		FROM prediction pr
		JOIN auction_participant ap ON ap.auction_participant_id = pr.auction_participant_id
		LEFT JOIN prediction_result result ON result.prediction_id = pr.prediction_id
		WHERE ap.auction_room_id = :auctionId
		  AND ap.member_id = :memberId
		""";

	/**
	 * 밴드별 집계. <b>개별 예측가는 뽑지 않는다</b> — 인원과 지급 합계뿐이다(명세 §규칙).
	 * 밴드 분류는 저장된 {@code reward_multiplier}를 쓴다: 정산 시점의 정책이 그 값에 박혀 있어서,
	 * 배수가 나중에 바뀌어도 지난 경매의 결과가 흔들리지 않는다.
	 */
	private static final String SELECT_BANDS = """
		SELECT
			result.reward_multiplier,
			COUNT(*),
			COALESCE(SUM(result.payout_amount), 0)
		FROM prediction_result result
		JOIN prediction pr ON pr.prediction_id = result.prediction_id
		JOIN auction_participant ap ON ap.auction_participant_id = pr.auction_participant_id
		WHERE ap.auction_room_id = :auctionId
		GROUP BY result.reward_multiplier
		ORDER BY result.reward_multiplier DESC
		""";

	private final EntityManager entityManager;

	public JpaAuctionResultQueryAdapter(EntityManager entityManager) {
		this.entityManager = entityManager;
	}

	@Override
	public Optional<AuctionResultHeaderRow> findHeader(long auctionId) {
		List<?> rows = entityManager.createNativeQuery(SELECT_HEADER)
			.setParameter("auctionId", auctionId)
			.getResultList();
		if (rows.isEmpty()) {
			return Optional.empty();
		}
		Object[] row = (Object[]) rows.get(0);
		return Optional.of(new AuctionResultHeaderRow(
			toLong(row[0]),
			toLong(row[1]),
			(String) row[2],
			(String) row[3],
			row[4] == null ? null : toLong(row[4]),
			row[5] == null ? null : toLong(row[5]),
			(String) row[6]
		));
	}

	@Override
	public List<MaskedBidRow> findBids(long auctionId) {
		List<?> rows = entityManager.createNativeQuery(SELECT_BIDS)
			.setParameter("auctionId", auctionId)
			.getResultList();
		return rows.stream()
			.map(Object[].class::cast)
			.map(row -> new MaskedBidRow(
				toLong(row[0]),
				(String) row[1],
				toLong(row[2]),
				toInstant(row[3])
			))
			.toList();
	}

	@Override
	public Optional<MyBidRow> findMyBid(long auctionId, long memberId) {
		List<?> rows = entityManager.createNativeQuery(SELECT_MY_BID)
			.setParameter("auctionId", auctionId)
			.setParameter("memberId", memberId)
			.getResultList();
		if (rows.isEmpty()) {
			return Optional.empty();
		}
		Object[] row = (Object[]) rows.get(0);
		return Optional.of(new MyBidRow(
			toLong(row[0]),
			toLong(row[1]),
			Boolean.TRUE.equals(row[2])
		));
	}

	@Override
	public Optional<MyPredictionRow> findMyPrediction(long auctionId, long memberId) {
		List<?> rows = entityManager.createNativeQuery(SELECT_MY_PREDICTION)
			.setParameter("auctionId", auctionId)
			.setParameter("memberId", memberId)
			.getResultList();
		if (rows.isEmpty()) {
			return Optional.empty();
		}
		Object[] row = (Object[]) rows.get(0);
		return Optional.of(new MyPredictionRow(
			toLong(row[0]),
			toLong(row[1]),
			toLong(row[2]),
			(String) row[3],
			(BigDecimal) row[4],
			row[5] == null ? null : toLong(row[5])
		));
	}

	@Override
	public List<PredictionBandRow> findPredictionBands(long auctionId) {
		List<?> rows = entityManager.createNativeQuery(SELECT_BANDS)
			.setParameter("auctionId", auctionId)
			.getResultList();
		return rows.stream()
			.map(Object[].class::cast)
			.map(row -> new PredictionBandRow(
				bandOf(((Number) row[0]).intValue()),
				toLong(row[1]),
				toLong(row[2])
			))
			.toList();
	}

	/** 저장된 배수 → 밴드. {@code ck_prediction_result_multiplier}가 0·1·3·5만 허용한다 */
	private static PredictionErrorBand bandOf(int multiplier) {
		return switch (multiplier) {
			case 5 -> PredictionErrorBand.WITHIN_1;
			case 3 -> PredictionErrorBand.WITHIN_3;
			case 1 -> PredictionErrorBand.WITHIN_5;
			default -> PredictionErrorBand.MISS;
		};
	}

	private static long toLong(Object value) {
		return ((Number) value).longValue();
	}

	private static Instant toInstant(Object value) {
		if (value instanceof Timestamp timestamp) {
			return timestamp.toInstant();
		}
		return (Instant) value;
	}
}
