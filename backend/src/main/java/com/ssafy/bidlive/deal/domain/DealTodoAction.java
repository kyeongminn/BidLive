package com.ssafy.bidlive.deal.domain;

/**
 * 「내 거래 할 일」이 내려주는 액션 3종이다. 버튼 문구와 안내까지 **서버가 정한다** — 명세가
 * {@code actionLabel}·{@code actionDescription}을 응답 필드로 두었고, 화면이 상태·역할 조합을
 * 다시 해석하지 않게 하려는 설계다.
 *
 * <p>상태만 있으면 액션이 결정된다. 역할은 「할 일 판정 규칙」이 상태별로 한 쪽만 주체로 지정하기
 * 때문이다(주소=구매자, 발송=판매자, 수령=구매자) — 그 판정은 조회 쿼리의 WHERE가 담당한다.
 */
public enum DealTodoAction {
	SUBMIT_ADDRESS("배송지 입력", "상품을 받을 배송지를 입력해 주세요.", "address"),
	CONFIRM_SHIPMENT("발송 확인", "상품을 발송한 뒤 발송 확인을 완료해 주세요.", "shipment"),
	CONFIRM_RECEIPT("수령 확인", "상품을 확인한 뒤 수령 확인을 완료해 주세요.", "receipt");

	private final String label;
	private final String description;
	private final String pathSegment;

	DealTodoAction(String label, String description, String pathSegment) {
		this.label = label;
		this.description = description;
		this.pathSegment = pathSegment;
	}

	/** 상태에 대응하는 액션. 할 일이 아닌 상태는 조회 단계에서 걸러지므로 여기 오면 계약 위반이다. */
	public static DealTodoAction forStatus(DealStatus status) {
		return switch (status) {
			case WAITING_ADDRESS -> SUBMIT_ADDRESS;
			case WAITING_SHIPMENT -> CONFIRM_SHIPMENT;
			case WAITING_RECEIPT -> CONFIRM_RECEIPT;
			case COMPLETED, AUTO_COMPLETED, CANCELLED -> throw new IllegalArgumentException(
				"할 일이 없는 거래 상태다: " + status
			);
		};
	}

	public String label() {
		return label;
	}

	public String description() {
		return description;
	}

	/**
	 * 명세 예시(`/deals/300/address`)를 그대로 만든다.
	 *
	 * <p>프론트는 이 값을 쓰지 않는다 — 와이어프레임에 거래 화면이 없어 대응 라우트를 만들지 않았고
	 * 분기는 {@code actionCode}로 한다(S15P11A704-380에서 조율 중). 명세 응답 필드라 계속 내려준다.
	 */
	public String pathFor(long dealId) {
		return "/deals/" + dealId + "/" + pathSegment;
	}
}
