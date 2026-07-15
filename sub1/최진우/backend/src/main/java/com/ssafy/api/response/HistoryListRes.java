package com.ssafy.api.response;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.ConferenceHistory;

import io.swagger.annotations.ApiModel;
import io.swagger.annotations.ApiModelProperty;
import lombok.Getter;
import lombok.Setter;

/**
 * 지난 회의 이력 조회 API ([GET] /api/v1/histories) 요청에 대한 응답값 정의.
 */
@Getter
@Setter
@ApiModel("HistoryListResponse")
public class HistoryListRes extends BaseResponseBody {
	@ApiModelProperty(name = "지난 회의 이력 목록")
	List<HistoryRes> histories;

	public static HistoryListRes of(Integer statusCode, String message, List<ConferenceHistory> histories) {
		HistoryListRes res = new HistoryListRes();
		res.setStatusCode(statusCode);
		res.setMessage(message);
		res.setHistories(histories.stream().map(HistoryRes::of).collect(Collectors.toList()));
		return res;
	}

	@Getter
	@Setter
	@ApiModel("HistoryResponse")
	public static class HistoryRes {
		Long id;
		Long conferenceId;
		String conferenceTitle;
		String categoryName;
		LocalDateTime joinedAt;
		LocalDateTime leftAt;

		public static HistoryRes of(ConferenceHistory history) {
			HistoryRes res = new HistoryRes();
			res.setId(history.getId());
			res.setJoinedAt(history.getJoinedAt());
			res.setLeftAt(history.getLeftAt());
			if (history.getConference() != null) {
				res.setConferenceId(history.getConference().getId());
				res.setConferenceTitle(history.getConference().getTitle());
				if (history.getConference().getCategory() != null) {
					res.setCategoryName(history.getConference().getCategory().getName());
				}
			}
			return res;
		}
	}
}
