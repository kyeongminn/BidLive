package com.ssafy.api.request;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@ApiModel("UserUpdatePatchRequest")
public class UserUpdatePatchReq {
    @ApiModelProperty(name = "소속", example = "SSAFY")
    private String department;
    @ApiModelProperty(name = "직책", example = "교육생")
    private String position;
    @ApiModelProperty(name = "이름", example = "홍길동")
    private String name;
}
