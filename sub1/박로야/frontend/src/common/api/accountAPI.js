import $axios from "axios";

/**
 * 로그인 요청을 수행하는 api 호출 함수
 *
 * @param { object } payload 로그인 정보 - { id: stirng, password: string }
 * @returns Promise
 */
const requestLogin = payload => $axios.post("/auth/login", payload);

/**
 * 회원가입 요청을 수행하는 api 호출 함수
 *
 * @param { object } payload 회원가입 정보 - { department, position, name, user_id, password }
 * @returns Promise
 */
const requestRegister = payload => $axios.post("/users", payload);

/**
 * 아이디 중복 확인 api 호출 함수 - 이미 존재하면 409로 응답
 *
 * @param { string } id 중복 확인할 아이디
 * @returns Promise
 */
const requestCheckDuplicateId = id => $axios.get(`/users/${encodeURIComponent(id)}`);

/**
 * 로그인한 유저 본인 정보 조회 api 호출 함수
 *
 * @returns Promise
 */
const requestMe = () => $axios.get("/users/me");

/**
 * 로그인한 유저 본인 정보 수정 api 호출 함수
 *
 * @param { object } payload 수정할 정보 - { department, position, name }
 * @returns Promise
 */
const requestUpdateMe = payload => $axios.patch("/users/me", payload);

/**
 * 로그인한 유저 본인 탈퇴 api 호출 함수
 *
 * @returns Promise
 */
const requestDeleteMe = () => $axios.delete("/users/me");

export {
  requestLogin,
  requestRegister,
  requestCheckDuplicateId,
  requestMe,
  requestUpdateMe,
  requestDeleteMe
};
