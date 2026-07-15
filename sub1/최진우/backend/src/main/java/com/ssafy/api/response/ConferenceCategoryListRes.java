package com.ssafy.api.response;

import java.util.List;
import java.util.stream.Collectors;

import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.ConferenceCategory;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 카테고리 목록 조회 API ([GET] /api/v1/conference-categories) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceCategoryListResponse")
public class ConferenceCategoryListRes extends BaseResponseBody {
	@ApiModelProperty(name = "카테고리 목록")
	List<CategoryRes> categories;

	public static ConferenceCategoryListRes of(Integer statusCode, String message,
			List<ConferenceCategory> categories) {
		ConferenceCategoryListRes res = new ConferenceCategoryListRes();
		res.setStatusCode(statusCode);
		res.setMessage(message);
		res.setCategories(categories.stream().map(CategoryRes::of).collect(Collectors.toList()));
		return res;
	}

	@Getter
	@Setter
	@ApiModel("CategoryResponse")
	public static class CategoryRes {
		Long id;
		String name;

		public static CategoryRes of(ConferenceCategory category) {
			CategoryRes res = new CategoryRes();
			res.setId(category.getId());
			res.setName(category.getName());
			return res;
		}
	}
}
