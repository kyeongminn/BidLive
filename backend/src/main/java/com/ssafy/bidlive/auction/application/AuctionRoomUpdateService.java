package com.ssafy.bidlive.auction.application;

import java.time.Clock;
import java.time.Instant;

import com.ssafy.bidlive.auction.domain.AuctionRoomUpdateErrorCode;
import com.ssafy.bidlive.auction.domain.AuctionStartType;
import com.ssafy.bidlive.auction.domain.AuctionStatus;
import com.ssafy.bidlive.product.application.ProductSnapshot;
import com.ssafy.bidlive.product.application.ProductUpdateCommand;
import com.ssafy.bidlive.product.application.ProductUpdateException;
import com.ssafy.bidlive.product.application.ProductUpdateService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 판매자가 시작 전 경매방을 부분 수정한다. 상품 쪽 값은 `product` 도메인 계약에 위임하고
 * 경매 조건만 직접 다룬다 — 두 갱신이 한 트랜잭션으로 묶인다.
 */
@Service
public class AuctionRoomUpdateService {

	private final AuctionRoomUpdatePersistence updatePersistence;
	private final ProductUpdateService productUpdateService;
	private final Clock clock;

	@Autowired
	public AuctionRoomUpdateService(
		AuctionRoomUpdatePersistence updatePersistence,
		ProductUpdateService productUpdateService
	) {
		this(updatePersistence, productUpdateService, Clock.systemUTC());
	}

	AuctionRoomUpdateService(
		AuctionRoomUpdatePersistence updatePersistence,
		ProductUpdateService productUpdateService,
		Clock clock
	) {
		this.updatePersistence = updatePersistence;
		this.productUpdateService = productUpdateService;
		this.clock = clock;
	}

	/**
	 * 판정 순서가 계약이다: 인증(401) → 빈 요청(400) → 없음·삭제됨(404) → 판매자 아님(403)
	 * → 시작됨(409) → 값 오류(400).
	 */
	@Transactional
	public AuctionRoomUpdateResult updateRoom(AuctionRoomUpdateCommand command) {
		if (command.memberId() == null) {
			throw new AuctionRoomUpdateException(AuctionRoomUpdateErrorCode.UNAUTHORIZED);
		}
		if (command.isEmpty()) {
			throw new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.EMPTY_UPDATE_REQUEST
			);
		}

		AuctionRoomUpdateTarget target = updatePersistence.findUpdateTarget(command.auctionId())
			.filter(found -> !found.deleted())
			.orElseThrow(() -> new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.AUCTION_NOT_FOUND
			));
		if (!command.memberId().equals(target.sellerId())) {
			throw new AuctionRoomUpdateException(AuctionRoomUpdateErrorCode.NOT_AUCTION_SELLER);
		}
		if (!AuctionStatus.WAITING.name().equals(target.status())) {
			throw new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.AUCTION_UPDATE_NOT_ALLOWED
			);
		}

		ResolvedAuction auction = resolveAuction(command, target);
		ProductSnapshot product = updateProduct(command, target);
		if (!command.hasNoAuctionChange()) {
			updatePersistence.updateAuctionRoom(
				command.auctionId(),
				auction.reservePrice(),
				auction.durationMinutes(),
				auction.startType(),
				auction.scheduledAt()
			);
		}

		return new AuctionRoomUpdateResult(
			target.auctionId(),
			target.productId(),
			target.status(),
			product.title(),
			product.description(),
			product.categoryCode(),
			product.imageUrl(),
			auction.reservePrice(),
			auction.durationMinutes(),
			auction.startType(),
			auction.scheduledAt(),
			updatePersistence.findLastUpdatedAt(command.auctionId())
		);
	}

	private ProductSnapshot updateProduct(
		AuctionRoomUpdateCommand command,
		AuctionRoomUpdateTarget target
	) {
		try {
			return productUpdateService.update(new ProductUpdateCommand(
				target.productId(),
				target.sellerId(),
				command.title(),
				command.description(),
				command.categoryCode(),
				command.imageUrl()
			));
		} catch (ProductUpdateException exception) {
			throw new AuctionRoomUpdateException(mapProductReason(exception), exception);
		}
	}

	private static AuctionRoomUpdateErrorCode mapProductReason(ProductUpdateException exception) {
		return switch (exception.getReason()) {
			// 경매방이 있으면 상품도 있어야 한다(FK) — 어긋났다면 방을 못 찾은 것과 같다
			case PRODUCT_NOT_FOUND -> AuctionRoomUpdateErrorCode.AUCTION_NOT_FOUND;
			case NOT_PRODUCT_OWNER -> AuctionRoomUpdateErrorCode.NOT_AUCTION_SELLER;
			// 없는 카테고리·형식 오류·클레임 못 한 이미지는 전부 요청 값 문제다
			case INVALID_REQUEST, IMAGE_NOT_CLAIMABLE ->
				AuctionRoomUpdateErrorCode.INVALID_AUCTION_REQUEST;
		};
	}

	/**
	 * `startType`과 `scheduledAt`은 따로 볼 수 없다 — DB 제약(`ck_auction_room_schedule`)이
	 * `IMMEDIATE`면 `scheduled_at IS NULL`, `SCHEDULED`면 `NOT NULL`을 요구한다.
	 */
	private ResolvedAuction resolveAuction(
		AuctionRoomUpdateCommand command,
		AuctionRoomUpdateTarget target
	) {
		long reservePrice = command.reservePrice() == null
			? target.reservePrice()
			: command.reservePrice();
		int durationMinutes = command.durationMinutes() == null
			? target.durationMinutes()
			: command.durationMinutes();
		if (reservePrice <= 0 || durationMinutes <= 0) {
			throw new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.INVALID_AUCTION_REQUEST
			);
		}

		AuctionStartType startType = parseStartType(command.startType(), target.startType());
		if (startType == AuctionStartType.IMMEDIATE) {
			// 명세: "IMMEDIATE로 변경하면 scheduledAt은 제거한다". 그런데 같은 요청에 예약 시각이
			// 함께 오면 모순이다 — 조용히 버리면 예약이 걸렸다고 오해하므로 거절한다.
			if (command.scheduledAt() != null) {
				throw new AuctionRoomUpdateException(
					AuctionRoomUpdateErrorCode.INVALID_AUCTION_REQUEST
				);
			}
			return new ResolvedAuction(reservePrice, durationMinutes, startType, null);
		}

		Instant scheduledAt = command.scheduledAt() == null
			? target.scheduledAt()
			: command.scheduledAt();
		if (scheduledAt == null || !scheduledAt.isAfter(clock.instant())) {
			throw new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.INVALID_AUCTION_REQUEST
			);
		}
		return new ResolvedAuction(reservePrice, durationMinutes, startType, scheduledAt);
	}

	private static AuctionStartType parseStartType(String requested, String current) {
		try {
			return AuctionStartType.from(requested == null ? current : requested);
		} catch (IllegalArgumentException exception) {
			throw new AuctionRoomUpdateException(
				AuctionRoomUpdateErrorCode.INVALID_AUCTION_REQUEST,
				exception
			);
		}
	}

	private record ResolvedAuction(
		long reservePrice,
		int durationMinutes,
		AuctionStartType startType,
		Instant scheduledAt
	) {
	}
}
