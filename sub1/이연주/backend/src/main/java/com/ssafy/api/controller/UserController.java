package com.ssafy.api.controller;

import com.ssafy.api.request.UserRegisterPostReq;
import com.ssafy.api.request.UserUpdatePatchReq;
import com.ssafy.api.response.UserRes;
import com.ssafy.api.service.UserService;
import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.User;
import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiParam;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import springfox.documentation.annotations.ApiIgnore;

import java.util.HashMap;
import java.util.Map;

@Api(value = "유저 API", tags = {"User"})
@RestController
@RequestMapping("/api/v1/users")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping
    @ApiOperation(value = "회원가입", notes = "회원 정보를 등록하고 비밀번호는 BCrypt로 암호화해 저장합니다.")
    @ApiResponses({
            @ApiResponse(code = 201, message = "성공"),
            @ApiResponse(code = 409, message = "이미 존재하는 아이디")
    })
    public ResponseEntity<BaseResponseBody> register(
            @RequestBody @ApiParam(value = "회원가입 정보", required = true) UserRegisterPostReq request) {
        if (request.getId() == null || request.getPassword() == null) {
            return ResponseEntity.badRequest().body(BaseResponseBody.of(400, "user_id와 password는 필수입니다."));
        }
        if (userService.existsByUserId(request.getId())) {
            return ResponseEntity.status(409).body(BaseResponseBody.of(409, "이미 존재하는 사용자 ID입니다"));
        }
        userService.createUser(request);
        return ResponseEntity.status(201).body(BaseResponseBody.of(201, "Success"));
    }

    @GetMapping("/me")
    @ApiOperation(value = "내 프로필 조회")
    @ApiResponses({
            @ApiResponse(code = 200, message = "성공", response = UserRes.class),
            @ApiResponse(code = 401, message = "인증 실패")
    })
    public ResponseEntity<UserRes> getMyProfile(@ApiIgnore Authentication authentication) {
        User user = userService.getUserByUserId(authentication.getName());
        return ResponseEntity.ok(UserRes.of(user));
    }

    @GetMapping("/{userId}")
    @ApiOperation(value = "유저 ID 존재 여부 확인", notes = "이미 존재하면 409, 사용할 수 있으면 200을 응답합니다.")
    @ApiResponses({
            @ApiResponse(code = 200, message = "사용 가능한 아이디"),
            @ApiResponse(code = 409, message = "이미 존재하는 아이디")
    })
    public ResponseEntity<BaseResponseBody> checkUserId(
            @PathVariable @ApiParam(value = "확인할 사용자 ID", required = true) String userId) {
        if (userService.existsByUserId(userId)) {
            return ResponseEntity.status(409).body(BaseResponseBody.of(409, "이미 존재하는 사용자 ID입니다"));
        }
        return ResponseEntity.ok(BaseResponseBody.of(200, "Success"));
    }

    @GetMapping("/check-id")
    @ApiOperation(value = "유저 ID 사용 가능 여부 확인", notes = "프론트엔드 호환용 API입니다.")
    public ResponseEntity<Map<String, Boolean>> checkId(@RequestParam String id) {
        Map<String, Boolean> result = new HashMap<>();
        result.put("available", id != null && !id.trim().isEmpty() && !userService.existsByUserId(id));
        return ResponseEntity.ok(result);
    }

    @PatchMapping("/{userId}")
    @ApiOperation(value = "유저 정보 수정")
    @ApiResponses({
            @ApiResponse(code = 200, message = "성공"),
            @ApiResponse(code = 403, message = "본인 계정이 아님"),
            @ApiResponse(code = 404, message = "사용자 없음")
    })
    public ResponseEntity<BaseResponseBody> updateUser(
            @PathVariable String userId,
            @RequestBody UserUpdatePatchReq request,
            @ApiIgnore Authentication authentication) {
        if (!userId.equals(authentication.getName())) {
            return ResponseEntity.status(403).body(BaseResponseBody.of(403, "접근 권한이 없습니다."));
        }
        if (userService.updateUser(userId, request) == null) {
            return ResponseEntity.status(404).body(BaseResponseBody.of(404, "존재하지 않는 계정입니다."));
        }
        return ResponseEntity.ok(BaseResponseBody.of(200, "Success"));
    }

    @DeleteMapping("/{userId}")
    @ApiOperation(value = "회원 탈퇴", notes = "소유한 방, 참여 정보, 본인의 회의 이력과 사용자 정보를 삭제합니다.")
    @ApiResponses({
            @ApiResponse(code = 204, message = "성공"),
            @ApiResponse(code = 403, message = "본인 계정이 아님"),
            @ApiResponse(code = 404, message = "사용자 없음")
    })
    public ResponseEntity<BaseResponseBody> deleteUser(
            @PathVariable String userId,
            @ApiIgnore Authentication authentication) {
        if (!userId.equals(authentication.getName())) {
            return ResponseEntity.status(403).body(BaseResponseBody.of(403, "접근 권한이 없습니다."));
        }
        if (!userService.existsByUserId(userId)) {
            return ResponseEntity.status(404).body(BaseResponseBody.of(404, "존재하지 않는 계정입니다."));
        }
        userService.deleteUser(userId);
        return ResponseEntity.status(204).body(BaseResponseBody.of(204, "Success"));
    }
}
