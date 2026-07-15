package com.ssafy.api.request;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Pattern;
import javax.validation.constraints.Size;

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
	@NotBlank(message = "필수 입력 항목입니다.")
	@Size(max = 16, message = "최대 16자까지 입력 가능합니다.")
	String id;

	@ApiModelProperty(name="유저 Password", example="ssafy123!")
	@NotBlank(message = "필수 입력 항목입니다.")
	@Size(min = 9, max = 16, message = "비밀번호는 최소 9자, 최대 16자까지 입력 가능합니다.")
	@Pattern(
			regexp = "^(?=.*[A-Za-z])(?=.*\\d)(?=.*[^A-Za-z0-9]).+$",
			message = "비밀번호는 영문, 숫자, 특수문자가 조합되어야 합니다.")
	String password;

	@ApiModelProperty(name="이름", example="김싸피")
	@Size(max = 30, message = "최대 30자까지 입력 가능합니다.")
	String name;

	@ApiModelProperty(name="소속", example="개발1팀")
	@Size(max = 30, message = "최대 30자까지 입력 가능합니다.")
	String department;

	@ApiModelProperty(name="직책", example="팀장")
	@Size(max = 30, message = "최대 30자까지 입력 가능합니다.")
	String position;
}
