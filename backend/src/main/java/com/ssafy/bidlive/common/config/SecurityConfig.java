package com.ssafy.bidlive.common.config;

import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationFailureHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationSuccessHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.OAuth2CallbackProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableConfigurationProperties(OAuth2CallbackProperties.class)
public class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(
		HttpSecurity http,
		KakaoOAuth2AuthenticationSuccessHandler successHandler,
		KakaoOAuth2AuthenticationFailureHandler failureHandler
	) throws Exception {
		http
			.authorizeHttpRequests(authorize -> authorize
				.requestMatchers(
					"/oauth2/authorization/kakao",
					"/login/oauth2/code/kakao"
				).permitAll()
				.anyRequest().permitAll()
			)
			.formLogin(AbstractHttpConfigurer::disable)
			.httpBasic(AbstractHttpConfigurer::disable)
			.sessionManagement(session -> session
				.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
			)
			.oauth2Login(oauth2 -> oauth2
				.successHandler(successHandler)
				.failureHandler(failureHandler)
			);

		return http.build();
	}
}
