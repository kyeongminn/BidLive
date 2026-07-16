package com.ssafy.api.response;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
@ApiModel("ConferenceSummaryResponse")
public class ConferenceSummaryRes {
    @ApiModelProperty(name = "회의 ID") private Long id;
    @ApiModelProperty(name = "방 이름") private String title;
    @ApiModelProperty(name = "방 설명") private String description;
    @ApiModelProperty(name = "방장 사용자 ID") private String ownerUserId;
    @ApiModelProperty(name = "방장 이름") private String ownerName;
    @ApiModelProperty(name = "카테고리 ID") private Long categoryId;
    @ApiModelProperty(name = "카테고리 이름") private String categoryName;
    @ApiModelProperty(name = "현재 참여자 수") private Long participantCount;
}
