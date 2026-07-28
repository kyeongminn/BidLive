package com.ssafy.bidlive.media.application.port.out;

import com.ssafy.bidlive.media.domain.LiveSessionRole;

/**
 * 라이브 방송 세션 생성과 역할별 접속 토큰 발급을 외부 미디어 시스템에 위임하는 포트입니다.
 */
public interface LiveSessionGateway {

	String ensureSession(String roomId);

	String issueToken(String sessionId, LiveSessionRole role);
}
