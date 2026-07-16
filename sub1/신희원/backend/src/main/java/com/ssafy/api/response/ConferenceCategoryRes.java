package com.ssafy.api.response;

import com.ssafy.db.entity.ConferenceCategory;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 컨퍼런스 종류(카테고리) 조회 API 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceCategoryResponse")
public class ConferenceCategoryRes {
	@ApiModelProperty(name="카테고리 id")
	Long id;
	@ApiModelProperty(name="카테고리 이름")
	String name;

	public static ConferenceCategoryRes of(ConferenceCategory category) {
		ConferenceCategoryRes res = new ConferenceCategoryRes();
		res.setId(category.getId());
		res.setName(category.getName());
		return res;
	}
}
