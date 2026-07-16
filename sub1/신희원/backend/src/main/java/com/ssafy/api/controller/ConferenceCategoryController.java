package com.ssafy.api.controller;

import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.ConferenceCategoryRes;
import com.ssafy.api.service.ConferenceCategoryService;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;

/**
 * 컨퍼런스 종류(카테고리) 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "컨퍼런스 카테고리 API", tags = {"ConferenceCategory"})
@RestController
@RequestMapping("/api/v1/conference-categories")
public class ConferenceCategoryController {

	@Autowired
	ConferenceCategoryService conferenceCategoryService;

	@GetMapping()
	@ApiOperation(value = "컨퍼런스 카테고리 목록 조회", notes = "등록된 모든 컨퍼런스 카테고리 목록을 응답한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<List<ConferenceCategoryRes>> getCategories() {
		List<ConferenceCategoryRes> categories = conferenceCategoryService.getAllCategories().stream()
				.map(ConferenceCategoryRes::of)
				.collect(Collectors.toList());
		return ResponseEntity.status(200).body(categories);
	}
}
