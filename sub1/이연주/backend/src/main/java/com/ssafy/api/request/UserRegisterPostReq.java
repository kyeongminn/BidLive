package com.ssafy.api.request;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 유저 회원가입 API ([POST] /api/v1/users) 요청에 필요한 리퀘스트 바디 정의.
 */
@Getter
@Setter
@ApiModel("UserRegisterPostRequest")
public class UserRegisterPostReq {
	@ApiModelProperty(name="유저 ID", example="ssafy_web")
	@JsonProperty("user_id")
	@JsonAlias({"id", "userId"})
	String id;
	@ApiModelProperty(name="유저 Password", example="your_password")
	@JsonAlias("pasword")
	String password;
	@ApiModelProperty(name="소속", example="개발팀")
	String department;
	@ApiModelProperty(name="직책", example="개발자")
	String position;
	@ApiModelProperty(name="이름", example="김싸피")
	String name;
}
