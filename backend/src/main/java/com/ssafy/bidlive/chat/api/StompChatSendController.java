package com.ssafy.bidlive.chat.api;

import java.security.Principal;

import com.ssafy.bidlive.chat.api.dto.ChatSendRequest;
import com.ssafy.bidlive.chat.application.ChatSendCommand;
import com.ssafy.bidlive.chat.application.ChatSendException;
import com.ssafy.bidlive.chat.application.ChatSendService;
import com.ssafy.bidlive.common.security.SecurityPrincipal;
import com.ssafy.bidlive.common.websocket.StompErrorContext;
import com.ssafy.bidlive.common.websocket.StompErrorContextResolver;
import com.ssafy.bidlive.common.websocket.UserWebSocketErrorPublisher;
import org.springframework.messaging.Message;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

/** 인증된 STOMP 채팅 요청을 유스케이스로 전달하고 정책 실패를 개인 오류로 변환한다. */
@Controller
public class StompChatSendController {

	private final ChatSendService chatSendService;
	private final StompErrorContextResolver errorContextResolver;
	private final UserWebSocketErrorPublisher errorPublisher;

	public StompChatSendController(
		ChatSendService chatSendService,
		StompErrorContextResolver errorContextResolver,
		UserWebSocketErrorPublisher errorPublisher
	) {
		this.chatSendService = chatSendService;
		this.errorContextResolver = errorContextResolver;
		this.errorPublisher = errorPublisher;
	}

	@MessageMapping("/auctions/{auctionId}/chat")
	public void send(
		@DestinationVariable("auctionId") long auctionId,
		@Payload(required = false) ChatSendRequest request,
		Message<?> message
	) {
		String correlationId = request == null
			? null
			: request.clientMessageId();
		StompErrorContext errorContext = errorContextResolver.resolve(
			message,
			correlationId
		);

		try {
			SecurityPrincipal principal = requireSecurityPrincipal(
				errorContext.principal()
			);
			chatSendService.send(toCommand(auctionId, principal, request));
		} catch (ChatSendException exception) {
			errorPublisher.publish(errorContext, exception.errorCode());
		}
	}

	private ChatSendCommand toCommand(
		long auctionId,
		SecurityPrincipal principal,
		ChatSendRequest request
	) {
		if (request == null) {
			return new ChatSendCommand(
				auctionId,
				principal.memberId(),
				null,
				null,
				false
			);
		}

		return new ChatSendCommand(
			auctionId,
			principal.memberId(),
			request.clientMessageId(),
			request.content(),
			request.isQuestion()
		);
	}

	private SecurityPrincipal requireSecurityPrincipal(Principal principal) {
		if (principal instanceof SecurityPrincipal securityPrincipal) {
			return securityPrincipal;
		}

		throw new IllegalStateException(
			"authenticated STOMP SecurityPrincipal is required"
		);
	}
}
