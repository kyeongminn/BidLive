package com.ssafy.bidlive.auction.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.List;

import com.ssafy.bidlive.auction.application.AuctionForceEndPersistence.ResultCounts;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** 강제 종료 native persistence의 행 변환과 결과 행 재사용 분기를 검증한다. */
class JpaAuctionForceEndAdapterTest {

	private EntityManager entityManager;
	private Query query;
	private JpaAuctionForceEndAdapter adapter;

	@BeforeEach
	void setUp() {
		entityManager = mock(EntityManager.class);
		query = mock(Query.class);
		when(entityManager.createNativeQuery(anyString())).thenReturn(query);
		when(query.setParameter(anyString(), any())).thenReturn(query);
		adapter = new JpaAuctionForceEndAdapter(entityManager);
	}

	@Test
	void mapsForceEndTargetProjection() {
		// 배열 하나를 `List.of`에 넘기면 varargs로 펼쳐져 원소 3개짜리 리스트가 된다.
		when(query.getResultList()).thenReturn(Collections.singletonList(
			new Object[]{42L, "LIVE", Boolean.FALSE}
		));

		assertThat(adapter.findTarget(42L)).hasValueSatisfying(target -> {
			assertThat(target.auctionId()).isEqualTo(42L);
			assertThat(target.status()).isEqualTo("LIVE");
			assertThat(target.deleted()).isFalse();
		});
	}

	@Test
	void returnsEmptyWhenAuctionMissing() {
		when(query.getResultList()).thenReturn(List.of());

		assertThat(adapter.findTarget(42L)).isEmpty();
	}

	@Test
	void returnsInsertedResultIdWhenRowWasCreated() {
		when(query.getResultList()).thenReturn(List.<Object>of(900L));

		assertThat(adapter.createResultIfAbsent(42L, new ResultCounts(3, 5)))
			.isEqualTo(900L);
	}

	@Test
	void fallsBackToExistingResultIdWhenInsertConflicted() {
		// `ON CONFLICT DO NOTHING`은 충돌 시 RETURNING을 **비운다.** 여기서 기존 id를 못 찾으면
		// 재실행이 예측 정산에 엉뚱한 auctionResultId를 넘긴다.
		when(query.getResultList()).thenReturn(List.of());
		when(query.getSingleResult()).thenReturn(900L);

		assertThat(adapter.createResultIfAbsent(42L, new ResultCounts(0, 0)))
			.isEqualTo(900L);
	}

	@Test
	void mapsOutstandingHoldRows() {
		when(query.getResultList()).thenReturn(List.<Object>of(
			new Object[]{11L, 100L, 5_000L},
			new Object[]{12L, 200L, 3_000L}
		));

		assertThat(adapter.findOutstandingBidHolds(42L))
			.extracting("bidId", "memberId", "remainingHold")
			.containsExactly(
				org.assertj.core.groups.Tuple.tuple(11L, 100L, 5_000L),
				org.assertj.core.groups.Tuple.tuple(12L, 200L, 3_000L)
			);
	}

	@Test
	void mapsBidCounts() {
		when(query.getSingleResult()).thenReturn(new Object[]{3L, 5L});

		assertThat(adapter.countBids(42L)).isEqualTo(new ResultCounts(3, 5));
	}
}
