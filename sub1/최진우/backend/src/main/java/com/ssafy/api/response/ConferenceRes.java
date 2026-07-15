package com.ssafy.api.response;

import java.time.LocalDateTime;

import com.ssafy.db.entity.Conference;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 회의방 정보 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceResponse")
public class ConferenceRes {
	@ApiModelProperty(name = "회의방 식별자")
	Long id;

	@ApiModelProperty(name = "제목")
	String title;

	@ApiModelProperty(name = "설명")
	String description;

	@ApiModelProperty(name = "썸네일 URL")
	String thumbnailUrl;

	@ApiModelProperty(name = "최대 참여 인원")
	Integer maxParticipants;

	@ApiModelProperty(name = "상태", example = "OPEN")
	String status;

	@ApiModelProperty(name = "카테고리 식별자")
	Long categoryId;

	@ApiModelProperty(name = "카테고리 이름")
	String categoryName;

	@ApiModelProperty(name = "방장 아이디")
	String hostUserId;

	@ApiModelProperty(name = "방장 이름")
	String hostName;

	@ApiModelProperty(name = "생성 일시")
	LocalDateTime createdAt;

	public static ConferenceRes of(Conference conference) {
		ConferenceRes res = new ConferenceRes();
		res.setId(conference.getId());
		res.setTitle(conference.getTitle());
		res.setDescription(conference.getDescription());
		res.setThumbnailUrl(conference.getThumbnailUrl());
		res.setMaxParticipants(conference.getMaxParticipants());
		res.setStatus(conference.getStatus());
		res.setCreatedAt(conference.getCreatedAt());
		if (conference.getCategory() != null) {
			res.setCategoryId(conference.getCategory().getId());
			res.setCategoryName(conference.getCategory().getName());
		}
		if (conference.getHost() != null) {
			res.setHostUserId(conference.getHost().getUserId());
			res.setHostName(conference.getHost().getName());
		}
		return res;
	}
}
