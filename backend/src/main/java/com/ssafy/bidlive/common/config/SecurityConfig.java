package com.ssafy.bidlive.common.config;

import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationFailureHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.KakaoOAuth2AuthenticationSuccessHandler;
import com.ssafy.bidlive.auth.infrastructure.oauth2.OAuth2CallbackProperties;
import com.ssafy.bidlive.common.security.JwtAuthenticationFilter;
import com.ssafy.bidlive.common.security.JwtProperties;
import java.net.URI;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/** OAuth2 로그인과 API별 JWT 인증·CORS·CSRF 정책을 구성한다. */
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
		KakaoOAuth2AuthenticationFailureHandler failureHandler,
		JwtAuthenticationFilter jwtAuthenticationFilter
	) throws Exception {
		http
			.authorizeHttpRequests(authorize -> authorize
				.requestMatchers(
					"/oauth2/authorization/kakao",
					"/login/oauth2/code/kakao",
					"/api/v1/auth/oauth2/token"
				).permitAll()
				.requestMatchers(HttpMethod.GET, "/api/v1/terms").authenticated()
				.requestMatchers(
					HttpMethod.GET,
					"/api/v1/members/nickname-availability"
				).authenticated()
				.requestMatchers(
					HttpMethod.POST,
					"/api/v1/members/me/terms-agreements"
				).authenticated()
				.requestMatchers(
					HttpMethod.GET,
					"/api/v1/members/me"
				).authenticated()
				.requestMatchers(
					HttpMethod.PATCH,
					"/api/v1/members/me"
				).authenticated()
				.requestMatchers(
					HttpMethod.POST,
					"/api/v1/product-images"
				).authenticated()
				.requestMatchers(
					HttpMethod.POST,
					"/api/v1/auction-rooms"
				).authenticated()
				.requestMatchers(HttpMethod.POST, "/api/v1/auctions/*/bids").authenticated()
				.requestMatchers(
					HttpMethod.POST,
					"/api/v1/auctions/*/predictions"
				).authenticated()
				.requestMatchers(
					HttpMethod.POST,
					"/api/v1/rooms/*/live/publisher",
					"/api/v1/rooms/*/live/end",
					"/api/v1/rooms/*/live/snapshot"
				).authenticated()
				.requestMatchers(HttpMethod.POST, "/api/v1/ai/products/inspect").authenticated()
				.anyRequest().permitAll()
			)
			.cors(Customizer.withDefaults())
			.csrf(csrf -> csrf
				.ignoringRequestMatchers(
					"/api/v1/auth/oauth2/token",
					"/api/v1/auth/refresh",
					"/api/v1/auth/logout",
					"/api/v1/members/me/terms-agreements",
					"/api/v1/members/me",
					"/api/v1/product-images",
					"/api/v1/auction-rooms",
					"/api/v1/auctions/*/bids",
					"/api/v1/auctions/*/predictions",
					"/api/v1/rooms/*/live/publisher",
					"/api/v1/rooms/*/live/subscriber",
					"/api/v1/rooms/*/live/end",
					"/api/v1/rooms/*/live/snapshot",
					"/api/v1/ai/products/inspect"
				)
			)
			.exceptionHandling(exception -> exception
				.defaultAuthenticationEntryPointFor(
					new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
					PathPatternRequestMatcher.withDefaults().matcher("/api/**")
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
			)
			.addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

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
		configuration.setAllowedMethods(List.of("GET", "POST", "PATCH", "OPTIONS"));
		configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key"));
		configuration.setAllowCredentials(true);

		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", configuration);
		return source;
	}
}
