package com.ssafy.api.response;

import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.Conference;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 상세 조회 API ([GET] /api/v1/conferences/{conferenceId}) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceDetailResponse")
public class ConferenceDetailRes extends BaseResponseBody {
	@ApiModelProperty(name = "회의방 상세 정보")
	ConferenceRes conference;

	public static ConferenceDetailRes of(Integer statusCode, String message, Conference conference) {
		ConferenceDetailRes res = new ConferenceDetailRes();
		res.setStatusCode(statusCode);
		res.setMessage(message);
		res.setConference(conference == null ? null : ConferenceRes.of(conference));
		return res;
	}
}
