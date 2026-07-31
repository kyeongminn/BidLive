package com.ssafy.bidlive.auction.infrastructure;

import java.time.Instant;

import com.ssafy.bidlive.auction.domain.AuctionCanceledEvent;
import com.ssafy.bidlive.common.event.WsEvent;
import org.springframework.core.annotation.Order;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 커밋된 강제 종료만 경매방 전체에 `AUCTION_CANCELED`로 알린다.
 *
 * <p>이벤트 명세의 「발생 시점」이 <b>상태 반영과 포인트 환급 완료 후</b>라 `AFTER_COMMIT`이다.
 * 커밋 전에 쏘면 롤백된 종료를 화면이 확정으로 그린다.
 */
@Component
@Order(StompAuctionCanceledEventPublisher.LISTENER_ORDER)
public class StompAuctionCanceledEventPublisher {

	/**
	 * 실시간 입력 차단(`RedisAuctionStateCloser`, order 0) **뒤에** 돈다.
	 *
	 * <p>먼저 돌면 종료를 알린 뒤에도 Redis 상태 Hash가 잠시 `LIVE`로 남아 그 사이 들어온 입찰이
	 * 받아진다. 그 홀드는 강제 종료가 이미 다 풀고 지나간 뒤라 아무도 해제하지 않는다
	 * (S15P11A704-537). 순서를 명시하지 않으면 빈 등록 순서에 달려 결정적이지 않다.
	 */
	static final int LISTENER_ORDER = 100;

	static final String DESTINATION_PATTERN = "/topic/auctions/%d";
	static final String EVENT_TYPE = "AUCTION_CANCELED";
	static final String RESULT_PATH_PATTERN = "/rooms/%d/nosale";

	private final SimpMessagingTemplate messagingTemplate;

	public StompAuctionCanceledEventPublisher(
		SimpMessagingTemplate messagingTemplate
	) {
		this.messagingTemplate = messagingTemplate;
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onCanceled(AuctionCanceledEvent event) {
		messagingTemplate.convertAndSend(
			DESTINATION_PATTERN.formatted(event.auctionId()),
			new WsEvent<>(
				EVENT_TYPE,
				new AuctionCanceledData(
					event.reason(),
					event.endedAt(),
					RESULT_PATH_PATTERN.formatted(event.auctionId())
				)
			)
		);
	}

	/**
	 * 이벤트 명세의 data 3필드.
	 *
	 * <p>`resultPath`가 낙찰 결과(`/rooms/{id}/result`)가 아니라 유찰 안내(`/nosale`)인 이유:
	 * 강제 종료는 낙찰자가 없어 역할 분기가 성립하지 않는다. 프론트도 두 화면을 별도 라우트로
	 * 나눠 두었고 서로의 결과를 받으면 상대 라우트로 replace한다.
	 */
	record AuctionCanceledData(
		String reason,
		Instant endedAt,
		String resultPath
	) {
	}
}
