package com.ssafy.bidlive.report.api;

import com.ssafy.bidlive.report.api.dto.AdminReportListResponse;
import com.ssafy.bidlive.report.application.AdminReportQueryService;
import com.ssafy.bidlive.report.domain.ReportedAuctionCursor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * ADMIN-01 운영자 신고 목록.
 *
 * <p>권한은 `SecurityConfig`가 경로 단위로 건다 — 이 레포는 메서드 시큐리티를 켜지 않는다.
 */
@RestController
@RequestMapping("/api/v1/admin/reports")
public class AdminReportController {

	private final AdminReportQueryService queryService;

	public AdminReportController(AdminReportQueryService queryService) {
		this.queryService = queryService;
	}

	@GetMapping
	public AdminReportListResponse getReports(
		@RequestParam(required = false, defaultValue = "false") boolean includeEnded,
		@RequestParam(required = false) String cursor,
		// int로 받으면 `size=abc`가 Spring 타입 변환에서 터져 이 봉투를 벗어난다.
		// 문자열로 받아 다른 파라미터와 같은 경로로 400을 낸다.
		@RequestParam(required = false) String size
	) {
		return AdminReportListResponse.from(queryService.getReportedAuctions(
			includeEnded,
			parseCursor(cursor),
			parseSize(size)
		));
	}

	private static ReportedAuctionCursor parseCursor(String cursor) {
		if (cursor == null || cursor.isBlank()) {
			return null;
		}
		try {
			return ReportedAuctionCursor.decode(cursor);
		} catch (IllegalArgumentException exception) {
			throw new ResponseStatusException(
				HttpStatus.BAD_REQUEST, "INVALID_CURSOR", exception
			);
		}
	}

	/** 없으면 0을 돌려 서비스의 기본값(20) 분기로 보낸다. */
	private static int parseSize(String size) {
		if (size == null || size.isBlank()) {
			return 0;
		}
		try {
			return Integer.parseInt(size);
		} catch (NumberFormatException exception) {
			throw new ResponseStatusException(
				HttpStatus.BAD_REQUEST, "INVALID_SIZE", exception
			);
		}
	}
}
