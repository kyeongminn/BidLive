package com.ssafy.bidlive.common.config;

import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationFailureHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationSuccessHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.OAuth2CallbackProperties;
import com.ssafy.bidlive.common.security.JwtProperties;
import java.net.URI;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableConfigurationProperties({
	OAuth2CallbackProperties.class,
	JwtProperties.class
})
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
					"/login/oauth2/code/kakao",
					"/api/v1/auth/oauth2/token"
				).permitAll()
				.anyRequest().permitAll()
			)
			.cors(Customizer.withDefaults())
			.csrf(csrf -> csrf
				.ignoringRequestMatchers(
					"/api/v1/auth/oauth2/token",
					// LIVE-01: OpenVidu 연동 및 FE 연동 검증용 한시적 예외. 인증·인가 정책이
					// 확정되면 이 한 줄만 제거한다.
					"/api/v1/rooms/*/live/**"
				)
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

	@Bean
	CorsConfigurationSource corsConfigurationSource(
		OAuth2CallbackProperties oauth2Properties
	) {
		URI callbackUri = oauth2Properties.frontendCallbackUri();
		String frontendOrigin = callbackUri.getScheme() + "://" + callbackUri.getAuthority();

		CorsConfiguration configuration = new CorsConfiguration();
		configuration.setAllowedOrigins(List.of(frontendOrigin));
		configuration.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
		configuration.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		configuration.setAllowCredentials(true);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", configuration);
		return source;
	}
}
