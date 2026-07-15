package com.ssafy.api.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.ConferenceDetailRes;
import com.ssafy.api.response.ConferenceListRes;
import com.ssafy.api.service.ConferenceService;
import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.Conference;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiParam;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;

/**
 * 회의방 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "회의방 API", tags = {"Conference"})
@RestController
@RequestMapping("/api/v1/conferences")
public class ConferenceController {

	@Autowired
	ConferenceService conferenceService;

	@GetMapping()
	@ApiOperation(value = "회의방 목록 조회", notes = "검색어와 정렬 조건에 따라 회의방 목록을 조회한다. 비로그인 상태에서도 조회 가능하다.")
	@ApiResponses({
		@ApiResponse(code = 200, message = "성공", response = ConferenceListRes.class),
		@ApiResponse(code = 500, message = "서버 오류", response = BaseResponseBody.class)
	})
	public ResponseEntity<ConferenceListRes> getConferences(
			@RequestParam(required = false) @ApiParam(value = "검색어(제목/설명)") String keyword,
			@RequestParam(required = false) @ApiParam(value = "카테고리 식별자") Long categoryId,
			@RequestParam(required = false, defaultValue = "latest") @ApiParam(value = "정렬 조건: latest | oldest | title") String sort,
			@RequestParam(required = false, defaultValue = "1") @ApiParam(value = "페이지 번호(1부터 시작)") int page,
			@RequestParam(required = false, defaultValue = "12") @ApiParam(value = "페이지 크기. 0 이면 전체 조회") int size) {

		List<Conference> conferences = conferenceService.getConferences(keyword, categoryId, sort, page, size);
		long totalCount = conferenceService.countConferences(keyword, categoryId);

		return ResponseEntity.status(200).body(ConferenceListRes.of(200, "Success", conferences, totalCount));
	}

	@GetMapping("/{conferenceId}")
	@ApiOperation(value = "회의방 상세 조회", notes = "회의방 식별자로 상세 정보를 조회한다. 로그인이 필요하다.")
	@ApiResponses({
		@ApiResponse(code = 200, message = "성공", response = ConferenceDetailRes.class),
		@ApiResponse(code = 401, message = "인증 실패", response = BaseResponseBody.class),
		@ApiResponse(code = 403, message = "접근 권한 없음", response = BaseResponseBody.class),
		@ApiResponse(code = 404, message = "회의방 없음", response = BaseResponseBody.class)
	})
	public ResponseEntity<ConferenceDetailRes> getConference(
			@PathVariable @ApiParam(value = "회의방 식별자", required = true) Long conferenceId) {

		Conference conference = conferenceService.getConferenceById(conferenceId);

		return ResponseEntity.status(200).body(ConferenceDetailRes.of(200, "Success", conference));
	}
}
