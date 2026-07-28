package com.ssafy.bidlive.media.api;

import com.ssafy.bidlive.media.api.dto.LiveTokenResponse;
import com.ssafy.bidlive.media.application.LiveSessionService;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 방 단위 라이브 방송의 송출·시청 토큰 발급 요청을 받는 진입점입니다. */
@RestController
@RequestMapping("/api/v1/rooms/{roomId}/live")
public class LiveTokenController {

	private final LiveSessionService liveSessionService;

	public LiveTokenController(LiveSessionService liveSessionService) {
		this.liveSessionService = liveSessionService;
	}

	/** TODO(LIVE-01): Seller 권한 검증이 붙기 전까지는 인증 사용자 정보를 전달하지 않는다. */
	@PostMapping("/publisher")
	public LiveTokenResponse issuePublisherToken(@PathVariable String roomId) {
		return LiveTokenResponse.from(liveSessionService.issuePublisherToken(roomId));
	}

	/** TODO(LIVE-01): 인증 사용자 검증이 붙기 전까지는 인증 사용자 정보를 전달하지 않는다. */
	@PostMapping("/subscriber")
	public LiveTokenResponse issueSubscriberToken(@PathVariable String roomId) {
		return LiveTokenResponse.from(liveSessionService.issueSubscriberToken(roomId));
	}
}
