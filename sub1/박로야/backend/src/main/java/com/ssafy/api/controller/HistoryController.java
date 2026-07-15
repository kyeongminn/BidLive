package com.ssafy.api.controller;

import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.ConferenceHistoryRes;
import com.ssafy.api.service.ConferenceService;
import com.ssafy.api.service.HistoryService;
import com.ssafy.common.auth.SsafyUserDetails;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceHistory;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;
import springfox.documentation.annotations.ApiIgnore;

/**
 * 지난 회의 이력 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "지난 회의 이력 API", tags = {"History"})
@RestController
@RequestMapping("/api/v1/histories")
public class HistoryController {

	@Autowired
	HistoryService historyService;

	@Autowired
	ConferenceService conferenceService;

	@GetMapping()
	@ApiOperation(value = "지난 회의 이력 조회", notes = "로그인한 본인의 컨퍼런스 참여 이력을 최신순으로 응답한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<List<ConferenceHistoryRes>> getHistories(@ApiIgnore Authentication authentication) {
		SsafyUserDetails userDetails = (SsafyUserDetails) authentication.getDetails();
		Long userId = userDetails.getUser().getId();

		List<ConferenceHistoryRes> histories = historyService.getHistoriesByUserId(userId).stream()
				.map(this::toRes)
				.collect(Collectors.toList());
		return ResponseEntity.status(200).body(histories);
	}

	private ConferenceHistoryRes toRes(ConferenceHistory history) {
		Conference conference = conferenceService.getConferenceById(history.getConferenceId());
		return ConferenceHistoryRes.of(history, conference);
	}
}
