package com.ssafy.api.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.HistoryListRes;
import com.ssafy.api.service.HistoryService;
import com.ssafy.common.auth.SsafyUserDetails;
import com.ssafy.common.model.response.BaseResponseBody;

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

	@GetMapping()
	@ApiOperation(value = "지난 회의 이력 조회", notes = "로그인한 회원 본인이 참여했던 회의 이력을 최신순으로 조회한다.")
	@ApiResponses({
		@ApiResponse(code = 200, message = "성공", response = HistoryListRes.class),
		@ApiResponse(code = 401, message = "인증 실패", response = BaseResponseBody.class),
		@ApiResponse(code = 403, message = "접근 권한 없음", response = BaseResponseBody.class)
	})
	public ResponseEntity<HistoryListRes> getHistories(@ApiIgnore Authentication authentication) {
		SsafyUserDetails userDetails = (SsafyUserDetails) authentication.getDetails();
		Long userPk = userDetails.getUser().getId();

		return ResponseEntity.status(200)
				.body(HistoryListRes.of(200, "Success", historyService.getHistoriesByUserId(userPk)));
	}
}
