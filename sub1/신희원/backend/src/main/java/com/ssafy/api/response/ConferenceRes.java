package com.ssafy.api.response;

import java.time.LocalDateTime;

import com.ssafy.db.entity.Conference;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 컨퍼런스(화상 회의 방) 목록/상세 조회 API 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceResponse")
public class ConferenceRes {
	@ApiModelProperty(name="컨퍼런스 id")
	Long id;
	@ApiModelProperty(name="방장(생성자) 유저 id")
	Long ownerId;
	@ApiModelProperty(name="컨퍼런스 카테고리 id")
	Long categoryId;
	@ApiModelProperty(name="회의 시작 시간")
	LocalDateTime callStartTime;
	@ApiModelProperty(name="회의 종료 시간")
	LocalDateTime callEndTime;
	@ApiModelProperty(name="썸네일 이미지 url")
	String thumbnailUrl;
	@ApiModelProperty(name="제목")
	String title;
	@ApiModelProperty(name="설명")
	String description;
	@ApiModelProperty(name="진행중 여부")
	Boolean isActive;

	public static ConferenceRes of(Conference conference) {
		ConferenceRes res = new ConferenceRes();
		res.setId(conference.getId());
		res.setOwnerId(conference.getOwnerId());
		res.setCategoryId(conference.getConferenceCategory());
		res.setCallStartTime(conference.getCallStartTime());
		res.setCallEndTime(conference.getCallEndTime());
		res.setThumbnailUrl(conference.getThumbnailUrl());
		res.setTitle(conference.getTitle());
		res.setDescription(conference.getDescription());
		res.setIsActive(conference.getIsActive());
		return res;
	}
}
