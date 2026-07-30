package com.ssafy.bidlive.auction.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.ssafy.bidlive.bid.infrastructure.redis.RedisAuctionStateInitializer;
import org.junit.jupiter.api.Test;
import org.springframework.core.annotation.AnnotationUtils;
import org.springframework.core.annotation.Order;

/**
 * `AUCTION_STARTED` 커밋 후 리스너 둘의 실행 순서를 잠근다 (MR !204 리뷰).
 *
 * <p>스프링은 리스너를 순차 호출하고 앞선 리스너가 던지면 뒤는 실행되지 않는다. 순서를 명시하지
 * 않으면 빈 등록 순서에 달려 결정적이지 않고, Redis가 죽었을 때 결과가 이렇게 갈린다.
 * <ul>
 *   <li>초기화 먼저 — 브로드캐스트도 안 나가 "시작이 안 됐다"로 보인다(되돌릴 수 있다)
 *   <li>브로드캐스트 먼저 — 전원 라이브인데 모든 입찰이 `AUCTION_NOT_FOUND`로 거절된다
 * </ul>
 *
 * <p>주석만으로는 다음 사람이 뒤집을 수 있어 순서 자체를 검증한다.
 */
class AuctionStartedListenerOrderTest {

	@Test
	void initializesBidStateBeforeBroadcastingToSubscribers() {
		int initializerOrder = orderOf(RedisAuctionStateInitializer.class);
		int publisherOrder = orderOf(StompAuctionStartedEventPublisher.class);

		assertThat(initializerOrder)
			.as("Redis 상태 초기화가 브로드캐스트보다 먼저 돌아야 한다")
			.isLessThan(publisherOrder);
	}

	@Test
	void declaresExplicitOrderOnBothListeners() {
		assertThat(AnnotationUtils.findAnnotation(RedisAuctionStateInitializer.class, Order.class))
			.as("순서를 명시하지 않으면 빈 등록 순서에 달린다")
			.isNotNull();
		assertThat(AnnotationUtils.findAnnotation(
			StompAuctionStartedEventPublisher.class, Order.class
		)).isNotNull();
	}

	private static int orderOf(Class<?> listener) {
		Order order = AnnotationUtils.findAnnotation(listener, Order.class);
		assertThat(order).as(listener.getSimpleName() + "에 @Order가 없다").isNotNull();
		return order.value();
	}
}
