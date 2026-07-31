package com.ssafy.bidlive.auction.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.ssafy.bidlive.bid.infrastructure.redis.RedisAuctionStateCloser;
import org.junit.jupiter.api.Test;
import org.springframework.core.annotation.AnnotationUtils;
import org.springframework.core.annotation.Order;

/**
 * `AUCTION_CANCELED` 커밋 후 리스너 둘의 실행 순서를 잠근다 (S15P11A704-537).
 *
 * <p>스프링은 리스너를 순차 호출하고 앞선 리스너가 던지면 뒤는 실행되지 않는다. 브로드캐스트가
 * 먼저 돌면 종료를 알린 뒤에도 Redis가 잠시 `LIVE`라 그 사이 입찰이 접수되고, 그 홀드는 강제
 * 종료가 이미 다 풀고 지나간 뒤라 아무도 해제하지 않는다 — 537이 고치려던 그 상태다.
 *
 * <p>주석만으로는 다음 사람이 뒤집을 수 있어 순서 자체를 검증한다.
 */
class AuctionCanceledListenerOrderTest {

	@Test
	void closesBidInputBeforeBroadcastingToSubscribers() {
		assertThat(orderOf(RedisAuctionStateCloser.class))
			.as("Redis 입력 차단이 브로드캐스트보다 먼저 돌아야 한다")
			.isLessThan(orderOf(StompAuctionCanceledEventPublisher.class));
	}

	@Test
	void declaresExplicitOrderOnBothListeners() {
		assertThat(AnnotationUtils.findAnnotation(RedisAuctionStateCloser.class, Order.class))
			.as("순서를 명시하지 않으면 빈 등록 순서에 달린다")
			.isNotNull();
		assertThat(AnnotationUtils.findAnnotation(
			StompAuctionCanceledEventPublisher.class, Order.class
		)).isNotNull();
	}

	private static int orderOf(Class<?> listener) {
		Order order = AnnotationUtils.findAnnotation(listener, Order.class);
		assertThat(order).as(listener.getSimpleName() + "에 @Order가 없다").isNotNull();
		return order.value();
	}
}
