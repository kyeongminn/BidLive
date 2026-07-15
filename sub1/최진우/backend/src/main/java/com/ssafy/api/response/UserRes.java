package com.ssafy.api.response;

import com.ssafy.db.entity.User;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 회원 본인 정보 조회 API ([GET] /api/v1/users/me) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("UserResponse")
public class UserRes{
	@ApiModelProperty(name="식별자")
	Long id;

	@ApiModelProperty(name="User ID")
	String userId;

	@ApiModelProperty(name="이름")
	String name;

	@ApiModelProperty(name="소속")
	String department;

	@ApiModelProperty(name="직책")
	String position;

	public static UserRes of(User user) {
		UserRes res = new UserRes();
		res.setId(user.getId());
		res.setUserId(user.getUserId());
		res.setName(user.getName());
		res.setDepartment(user.getDepartment());
		res.setPosition(user.getPosition());
		return res;
	}
}
