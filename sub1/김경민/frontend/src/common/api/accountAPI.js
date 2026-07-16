import $axios from "axios";

/**
 * 로그인 요청을 수행하는 api 호출 함수
 *
 * @param { object } payload 로그인 정보 - { id: stirng, password: string }
 * @returns Promise
 */
const requestLogin = payload => $axios.post("/auth/login", payload);

const requestSignup = payload => $axios.post("/users", payload);

const requestCheckUserId = userId => $axios.get(`/users/${userId}`);

const requestMyProfile = () => $axios.get("/users/me");

export { requestLogin, requestSignup, requestCheckUserId, requestMyProfile };
