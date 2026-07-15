package com.ssafy.api.response;

import java.util.List;
import java.util.stream.Collectors;

import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.Conference;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 목록 조회 API ([GET] /api/v1/conferences) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceListResponse")
public class ConferenceListRes extends BaseResponseBody {
	@ApiModelProperty(name = "회의방 목록")
	List<ConferenceRes> conferences;

	@ApiModelProperty(name = "검색 조건에 해당하는 전체 개수")
	long totalCount;

	public static ConferenceListRes of(Integer statusCode, String message, List<Conference> conferences,
			long totalCount) {
		ConferenceListRes res = new ConferenceListRes();
		res.setStatusCode(statusCode);
		res.setMessage(message);
		res.setConferences(conferences.stream().map(ConferenceRes::of).collect(Collectors.toList()));
		res.setTotalCount(totalCount);
		return res;
	}
}
