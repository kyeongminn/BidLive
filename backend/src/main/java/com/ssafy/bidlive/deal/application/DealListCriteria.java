package com.ssafy.bidlive.deal.application;

import com.ssafy.bidlive.deal.domain.DealListCursor;
import com.ssafy.bidlive.deal.domain.DealRole;
import com.ssafy.bidlive.deal.domain.DealStatus;

/** 내 거래 목록 조회 조건. `role`·`status`는 선택이고 생략하면 전체다 */
public record DealListCriteria(
	long memberId,
	DealRole role,
	DealStatus status,
	DealListCursor cursor,
	int size
) {
}
