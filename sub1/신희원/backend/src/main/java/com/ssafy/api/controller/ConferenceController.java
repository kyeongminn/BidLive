package com.ssafy.api.controller;

import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.response.ConferenceRes;
import com.ssafy.api.service.ConferenceService;
import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.Conference;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiParam;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;

/**
 * 컨퍼런스(화상 회의 방) 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "컨퍼런스 API", tags = {"Conference"})
@RestController
@RequestMapping("/api/v1/conferences")
public class ConferenceController {

	@Autowired
	ConferenceService conferenceService;

	@GetMapping()
	@ApiOperation(value = "방 목록 조회", notes = "제목 검색어, 카테고리, 정렬 조건에 따라 방 목록을 응답한다. 비로그인 상태에서도 조회 가능하다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<List<ConferenceRes>> getConferences(
			@RequestParam(required = false) @ApiParam(value = "제목 검색어") String title,
			@RequestParam(required = false) @ApiParam(value = "카테고리 id") Long categoryId,
			@RequestParam(required = false) @ApiParam(value = "정렬 - latest(기본값) 또는 oldest") String sort) {
		List<ConferenceRes> conferences = conferenceService.searchConferences(title, categoryId, sort).stream()
				.map(ConferenceRes::of)
				.collect(Collectors.toList());
		return ResponseEntity.status(200).body(conferences);
	}

	@GetMapping("/{id}")
	@ApiOperation(value = "방 상세 조회", notes = "방 id로 컨퍼런스 상세 정보를 응답한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 404, message = "존재하지 않는 방"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<?> getConference(
			@PathVariable @ApiParam(value = "조회할 방 id", required = true) Long id) {
		Conference conference = conferenceService.getConferenceById(id);
		if (conference == null) {
			return ResponseEntity.status(404).body(BaseResponseBody.of(404, "존재하지 않는 방입니다."));
		}
		return ResponseEntity.status(200).body(ConferenceRes.of(conference));
	}
}
