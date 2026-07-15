package com.ssafy.api.response;

import com.ssafy.common.model.response.BaseResponseBody;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 아이디 중복 확인 API ([GET] /api/v1/users/{userId}/duplicated) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("UserIdCheckResponse")
public class UserIdCheckRes extends BaseResponseBody {
	@ApiModelProperty(name = "중복 여부", example = "false")
	boolean duplicated;

	public static UserIdCheckRes of(Integer statusCode, String message, boolean duplicated) {
		UserIdCheckRes res = new UserIdCheckRes();
		res.setStatusCode(statusCode);
		res.setMessage(message);
		res.setDuplicated(duplicated);
		return res;
	}
}
