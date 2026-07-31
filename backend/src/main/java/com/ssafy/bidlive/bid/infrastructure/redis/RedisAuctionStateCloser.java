package com.ssafy.bidlive.bid.infrastructure.redis;

import java.util.Objects;

import com.ssafy.bidlive.auction.domain.AuctionCanceledEvent;
import com.ssafy.bidlive.common.support.redis.RealtimeAuctionRedisKey;
import org.springframework.core.annotation.Order;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 강제 종료(DEAL-09)가 확정되면 실시간 경매 상태 Hash의 `status`를 닫아 입찰·예측 접수를 막는다.
 *
 * <p>**이걸 안 하면 강제 종료해도 입찰이 계속 받아진다.** `bid-process.lua`와
 * `prediction-participation-process.lua`는 Postgres를 보지 않고 이 Hash의 `status`가 `LIVE`인지만
 * 본다. 그래서 방이 `ENDED`로 커밋돼도 Redis가 `LIVE`면 원래 `endAt`까지 접수가 계속되고,
 * 그 입찰이 새로 잡은 홀드는 **이미 홀드를 다 풀고 나간** 강제 종료가 풀어 줄 수 없다 —
 * 회원 잔액이 그대로 묶인다(S15P11A704-537).
 *
 * <p>{@link RedisAuctionStateInitializer}와 대칭이다. 경매 도메인은 사실(이벤트)만 발행하고
 * 자기 Key는 입찰 도메인이 건드린다 — 경매 쪽이 스크립트의 필드 이름·값을 알게 되면 스크립트가
 * 바뀔 때 조용히 갈린다. 커밋 이후에만 수신하므로 롤백된 종료는 Redis에도 남지 않는다.
 *
 * <p><b>`status`만 바꾸고 `endAt`은 그대로 둔다.</b> 두 스크립트가 `status`를 `endAt`보다 먼저
 * 보므로 `endAt`을 당겨도 도달하지 않는 죽은 수정이고, `endAt`은 실시간 화면·집계가 읽는
 * <b>예정</b> 마감이라 지우면 종료 이후 화면이 원래 마감 시각을 잃는다.
 *
 * <p><b>`SETTLING`이 아니라 `ENDED`다.</b> BID-07 비크리 엔진(`docs/api/auction/bid-07-...md`)이
 * `SETTLING`을 「정산을 선점했다」는 뜻으로 `LIVE`에서만 원자 전환해 쓰기로 돼 있다. 강제 종료는
 * 정산이 아니라 취소이고 환급까지 이미 끝냈으므로, 같은 명세가 「이미 `SETTLING` 또는 `ENDED`면
 * 중복 차감하지 않는다」로 정한 종착 값을 쓴다. 유찰·강제 종료 구분은 방 상태가 아니라
 * `auction_result.resultType`이 맡는다(같은 명세).
 *
 * <p><b>쓰기가 실패하면 던진다 — 삼키지 않는다.</b> `AFTER_COMMIT`이라 Postgres는 이미 커밋됐고
 * 환급도 끝났으므로, 남는 상태는 「DB는 `ENDED`인데 Redis만 `LIVE`」다. Redis가 죽어 있는 동안은
 * 입찰 스크립트도 같은 Redis를 못 써서 새 홀드가 생기지 않지만, 순간 단절이었다면 살아난 뒤
 * 원래 `endAt`까지 접수가 재개된다. 운영자는 force-end를 다시 부를 수 없고(두 번째 호출은 409
 * `AUCTION_NOT_ENDABLE`) 손으로 닫아야 한다:
 * {@code HSET bid:{bid}:auction:<auctionId>:state status ENDED} (Hash를 통째로 지워도 스크립트가
 * `AUCTION_NOT_FOUND`로 막는다). 던져야 500이 나가 운영자가 그 사실을 안다.
 */
@Component
@Order(RedisAuctionStateCloser.LISTENER_ORDER)
public class RedisAuctionStateCloser {

	/**
	 * `AUCTION_CANCELED` 구독자 중 **가장 먼저** 돈다. 브로드캐스트보다 앞이어야 한다.
	 *
	 * <p>스프링은 커밋 후 리스너를 순차 호출하고, 앞선 리스너가 던지면 뒤는 실행되지 않는다.
	 * 그래서 어느 쪽을 먼저 두느냐로 결과가 갈린다.
	 * <ul>
	 *   <li>차단 먼저(지금) — 성공 경로에서 「닫힌 뒤에 알린다」가 보장된다. 실패하면
	 *       브로드캐스트가 안 나가고 500이 뜬다. Redis가 죽은 동안은 입찰 스크립트도 못 도니
	 *       새 홀드는 안 생기고, 잃는 것은 통지 하나다
	 *   <li>브로드캐스트 먼저 — 종료를 알린 뒤에도 Redis가 잠시 `LIVE`라 그 사이 들어온 입찰이
	 *       **받아진다.** 그 홀드는 강제 종료가 이미 지나간 뒤라 아무도 안 푼다 — 537이 고치려는
	 *       바로 그 상태가 정상 경로에서 재현된다
	 * </ul>
	 *
	 * <p>순서를 명시하지 않으면 빈 등록 순서에 달려 둘 중 어디로 떨어질지 코드로 알 수 없다.
	 * **이 값을 브로드캐스트보다 크게 바꾸면 위 두 번째 상태가 된다.**
	 */
	static final int LISTENER_ORDER = 0;

	private static final String STATUS_FIELD = "status";
	private static final String ENDED_STATUS = "ENDED";

	private final StringRedisTemplate redisTemplate;

	public RedisAuctionStateCloser(StringRedisTemplate redisTemplate) {
		this.redisTemplate = Objects.requireNonNull(redisTemplate, "redisTemplate");
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	public void onAuctionCanceled(AuctionCanceledEvent event) {
		// 시작 전(`WAITING`) 방이면 Hash가 아직 없어 `status` 하나짜리 Hash가 생긴다. 그래도
		// 두 스크립트는 `AUCTION_NOT_LIVE`로 막으므로 결과가 같고, 없는 것을 확인하는 왕복을
		// 더할 값이 없다.
		redisTemplate.opsForHash().put(
			RealtimeAuctionRedisKey.auctionStateKey(event.auctionId()),
			STATUS_FIELD,
			ENDED_STATUS
		);
	}
}
