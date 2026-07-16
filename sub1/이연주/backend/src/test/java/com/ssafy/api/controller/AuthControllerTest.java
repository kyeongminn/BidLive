package com.ssafy.api.controller;

import com.ssafy.api.request.UserLoginPostReq;
import com.ssafy.api.response.UserLoginPostRes;
import com.ssafy.api.service.UserService;
import com.ssafy.db.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuthControllerTest {
    private AuthController controller;
    private UserService userService;
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        controller = new AuthController();
        userService = mock(UserService.class);
        passwordEncoder = mock(PasswordEncoder.class);
        controller.userService = userService;
        controller.passwordEncoder = passwordEncoder;
    }

    @Test
    void returns404WhenAccountDoesNotExist() {
        UserLoginPostReq request = loginRequest();
        when(userService.getUserByUserId("missing")).thenReturn(null);

        ResponseEntity<UserLoginPostRes> response = controller.login(request);

        assertEquals(404, response.getStatusCodeValue());
        assertEquals("존재하지 않는 계정입니다.", response.getBody().getMessage());
    }

    @Test
    void returns401WhenPasswordIsWrong() {
        UserLoginPostReq request = loginRequest();
        User user = new User();
        user.setPassword("encoded");
        when(userService.getUserByUserId("missing")).thenReturn(user);
        when(passwordEncoder.matches("password", "encoded")).thenReturn(false);

        ResponseEntity<UserLoginPostRes> response = controller.login(request);

        assertEquals(401, response.getStatusCodeValue());
        assertEquals("잘못된 비밀번호입니다.", response.getBody().getMessage());
    }

    private UserLoginPostReq loginRequest() {
        UserLoginPostReq request = new UserLoginPostReq();
        request.setId("missing");
        request.setPassword("password");
        return request;
    }
}
