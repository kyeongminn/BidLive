package com.ssafy.api.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.ConferenceCategoryListRes;
import com.ssafy.api.service.ConferenceService;
import com.ssafy.common.model.response.BaseResponseBody;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;

/**
 * 회의방 카테고리 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "회의방 카테고리 API", tags = {"ConferenceCategory"})
@RestController
@RequestMapping("/api/v1/conference-categories")
public class ConferenceCategoryController {

	@Autowired
	ConferenceService conferenceService;

	@GetMapping()
	@ApiOperation(value = "회의방 카테고리 목록 조회", notes = "회의방 분류에 사용할 카테고리 목록을 조회한다.")
	@ApiResponses({
		@ApiResponse(code = 200, message = "성공", response = ConferenceCategoryListRes.class),
		@ApiResponse(code = 401, message = "인증 실패", response = BaseResponseBody.class),
		@ApiResponse(code = 403, message = "접근 권한 없음", response = BaseResponseBody.class)
	})
	public ResponseEntity<ConferenceCategoryListRes> getConferenceCategories() {
		return ResponseEntity.status(200)
				.body(ConferenceCategoryListRes.of(200, "Success", conferenceService.getConferenceCategories()));
	}
}
