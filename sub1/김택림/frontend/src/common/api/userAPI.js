import $axios from "axios";

/**
 * 회원 가입을 수행하는 api 호출 함수
 *
 * @param { object } payload
 * @returns Promise
 */
const requestRegister = payload => $axios.post("/users", payload);

const requestCheckId = id => $axios.get("/users/check-id", {
  params: { id }
});

/**
 * 회원 정보 요청을 수행하는 api 호출 함수
 *
 * @returns Promise
 */
const requestMe = () => $axios.get("/users/me");

export { requestRegister, requestCheckId, requestMe };
