package com.ssafy.api.response;

import java.time.LocalDateTime;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceHistory;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 지난 회의 이력 조회 API 응답값 정의.
 */
@Getter
@Setter
@ApiModel("ConferenceHistoryResponse")
public class ConferenceHistoryRes {
	@ApiModelProperty(name="이력 id")
	Long id;
	@ApiModelProperty(name="컨퍼런스 id")
	Long conferenceId;
	@ApiModelProperty(name="컨퍼런스 제목")
	String conferenceTitle;
	@ApiModelProperty(name="컨퍼런스 썸네일 이미지 url")
	String conferenceThumbnailUrl;
	@ApiModelProperty(name="이력 종류 - CREATE, JOIN, EXIT")
	String action;
	@ApiModelProperty(name="이력 발생 시간")
	LocalDateTime insertedTime;

	public static ConferenceHistoryRes of(ConferenceHistory history, Conference conference) {
		ConferenceHistoryRes res = new ConferenceHistoryRes();
		res.setId(history.getId());
		res.setConferenceId(history.getConferenceId());
		res.setConferenceTitle(conference != null ? conference.getTitle() : null);
		res.setConferenceThumbnailUrl(conference != null ? conference.getThumbnailUrl() : null);
		res.setAction(history.getAction() != null ? history.getAction().name() : null);
		res.setInsertedTime(history.getInsertedTime());
		return res;
	}
}
