package com.ssafy.api.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssafy.api.request.UserRegisterPostReq;
import com.ssafy.api.request.UserUpdatePatchReq;
import com.ssafy.api.response.UserRes;
import com.ssafy.api.service.UserService;
import com.ssafy.common.auth.SsafyUserDetails;
import com.ssafy.common.model.response.BaseResponseBody;
import com.ssafy.db.entity.User;

import io.swagger.annotations.Api;
import io.swagger.annotations.ApiOperation;
import io.swagger.annotations.ApiParam;
import io.swagger.annotations.ApiResponse;
import io.swagger.annotations.ApiResponses;
import springfox.documentation.annotations.ApiIgnore;

/**
 * 유저 관련 API 요청 처리를 위한 컨트롤러 정의.
 */
@Api(value = "유저 API", tags = {"User"})
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

	@Autowired
	UserService userService;

	@PostMapping()
	@ApiOperation(value = "회원 가입", notes = "<strong>아이디와 패스워드</strong>를 통해 회원가입 한다.")
    @ApiResponses({
        @ApiResponse(code = 201, message = "성공"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> register(
			@RequestBody @ApiParam(value="회원가입 정보", required = true) UserRegisterPostReq registerInfo) {

		//임의로 리턴된 User 인스턴스. 현재 코드는 회원 가입 성공 여부만 판단하기 때문에 굳이 Insert 된 유저 정보를 응답하지 않음.
		userService.createUser(registerInfo);

		return ResponseEntity.status(201).body(BaseResponseBody.of(201, "Success"));
	}

	@GetMapping("/me")
	@ApiOperation(value = "회원 본인 정보 조회", notes = "로그인한 회원 본인의 정보를 응답한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공", response = UserRes.class),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<UserRes> getUserInfo(@ApiIgnore Authentication authentication) {
		/**
		 * 요청 헤더 액세스 토큰이 포함된 경우에만 실행되는 인증 처리이후, 리턴되는 인증 정보 객체(authentication) 통해서 요청한 유저 식별.
		 * 액세스 토큰이 없이 요청하는 경우, 403 에러({"error": "Forbidden", "message": "Access Denied"}) 발생.
		 */
		SsafyUserDetails userDetails = (SsafyUserDetails)authentication.getDetails();
		String userId = userDetails.getUsername();
		User user = userService.getUserByUserId(userId);

		return ResponseEntity.status(200).body(UserRes.of(user));
	}

	@GetMapping("/{userId}")
	@ApiOperation(value = "유저 아이디 중복 확인", notes = "회원가입 시 <strong>아이디</strong>가 이미 존재하는 사용자인지 확인한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "사용 가능한 아이디"),
        @ApiResponse(code = 409, message = "이미 존재하는 아이디"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> checkDuplicateId(
			@PathVariable @ApiParam(value = "중복 확인할 아이디", required = true) String userId) {
		if (userService.isDuplicatedUserId(userId)) {
			return ResponseEntity.status(409).body(BaseResponseBody.of(409, "이미 존재하는 사용자 ID입니다."));
		}
		return ResponseEntity.status(200).body(BaseResponseBody.of(200, "Success"));
	}

	@PatchMapping("/{id}")
	@ApiOperation(value = "유저 정보 수정", notes = "로그인한 회원 본인의 소속/직책/이름 정보를 수정한다.")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 403, message = "권한 없음"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> updateUser(
			@PathVariable @ApiParam(value = "수정할 유저 id", required = true) Long id,
			@RequestBody @ApiParam(value = "수정할 유저 정보", required = true) UserUpdatePatchReq updateInfo,
			@ApiIgnore Authentication authentication) {
		if (!isOwner(authentication, id)) {
			return ResponseEntity.status(403).body(BaseResponseBody.of(403, "권한이 없습니다."));
		}
		userService.updateUser(id, updateInfo);
		return ResponseEntity.status(200).body(BaseResponseBody.of(200, "Success"));
	}

	@DeleteMapping("/{id}")
	@ApiOperation(value = "유저 정보 삭제(회원 탈퇴)", notes = "로그인한 회원 본인 정보를 삭제하고, 본인이 생성한 방과 회의 이력을 함께 삭제한다.")
    @ApiResponses({
        @ApiResponse(code = 204, message = "성공"),
        @ApiResponse(code = 403, message = "권한 없음"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> deleteUser(
			@PathVariable @ApiParam(value = "삭제할 유저 id", required = true) Long id,
			@ApiIgnore Authentication authentication) {
		if (!isOwner(authentication, id)) {
			return ResponseEntity.status(403).body(BaseResponseBody.of(403, "권한이 없습니다."));
		}
		userService.deleteUser(id);
		return ResponseEntity.status(204).body(BaseResponseBody.of(204, "Success"));
	}

	@PatchMapping("/me")
	@ApiOperation(value = "본인 정보 수정", notes = "로그인한 회원 본인의 소속/직책/이름 정보를 수정한다. (id를 몰라도 되는 편의 엔드포인트)")
    @ApiResponses({
        @ApiResponse(code = 200, message = "성공"),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> updateMyInfo(
			@RequestBody @ApiParam(value = "수정할 유저 정보", required = true) UserUpdatePatchReq updateInfo,
			@ApiIgnore Authentication authentication) {
		userService.updateUser(getAuthenticatedUserId(authentication), updateInfo);
		return ResponseEntity.status(200).body(BaseResponseBody.of(200, "Success"));
	}

	@DeleteMapping("/me")
	@ApiOperation(value = "본인 탈퇴", notes = "로그인한 회원 본인 정보를 삭제하고, 본인이 생성한 방과 회의 이력을 함께 삭제한다. (id를 몰라도 되는 편의 엔드포인트)")
    @ApiResponses({
        @ApiResponse(code = 204, message = "성공"),
        @ApiResponse(code = 403, message = "인증 실패"),
        @ApiResponse(code = 500, message = "서버 오류")
    })
	public ResponseEntity<? extends BaseResponseBody> deleteMyAccount(@ApiIgnore Authentication authentication) {
		userService.deleteUser(getAuthenticatedUserId(authentication));
		return ResponseEntity.status(204).body(BaseResponseBody.of(204, "Success"));
	}

	// 요청자 본인의 정보에 대해서만 수정/삭제가 가능하도록 확인.
	private boolean isOwner(Authentication authentication, Long id) {
		return getAuthenticatedUserId(authentication).equals(id);
	}

	private Long getAuthenticatedUserId(Authentication authentication) {
		SsafyUserDetails userDetails = (SsafyUserDetails) authentication.getDetails();
		return userDetails.getUser().getId();
	}
}
