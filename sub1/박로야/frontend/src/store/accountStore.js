import {
  requestLogin,
  requestRegister,
  requestCheckDuplicateId,
  requestMe,
  requestUpdateMe,
  requestDeleteMe
} from "../common/api/accountAPI";

const state = {
  token: localStorage.getItem("accessToken") || null,
  user: null
};

const getters = {
  getToken: state => {
    return state.token;
  },
  getUser: state => {
    return state.user;
  },
  isLoggedIn: state => {
    return !!state.token;
  }
};

const mutations = {
  setToken: (state, token) => {
    state.token = token;
    if (token) {
      localStorage.setItem("accessToken", token);
    } else {
      localStorage.removeItem("accessToken");
    }
  },
  setUser: (state, user) => {
    state.user = user;
  }
};

const actions = {
  // 로그인 처리 후, 본인 정보까지 조회하여 저장
  loginAction: async ({ commit, dispatch }, loginData) => {
    const response = await requestLogin(loginData);
    commit("setToken", response.data.accessToken);
    await dispatch("fetchMeAction");
    return response;
  },

  // 토큰을 통해 로그인한 유저 본인 정보를 조회
  fetchMeAction: async ({ commit, state }) => {
    if (!state.token) {
      return;
    }
    const response = await requestMe();
    commit("setUser", response.data);
    return response;
  },

  // 회원가입 요청
  registerAction: async (_, registerData) => {
    return requestRegister(registerData);
  },

  // 아이디 중복 확인 요청 - true 면 이미 존재하는 아이디 (백엔드가 409로 응답)
  checkDuplicateIdAction: async (_, id) => {
    try {
      await requestCheckDuplicateId(id);
      return false;
    } catch (error) {
      if (error.response && error.response.status === 409) {
        return true;
      }
      throw error;
    }
  },

  // 로그아웃 처리 - 토큰 삭제 후 홈 메뉴로 페이지 리프레시
  logoutAction: ({ commit }) => {
    commit("setToken", null);
    commit("setUser", null);
    window.location.assign("/");
  },

  // 본인 정보(소속/직책/이름) 수정
  updateProfileAction: async ({ dispatch }, updateData) => {
    const response = await requestUpdateMe(updateData);
    await dispatch("fetchMeAction");
    return response;
  },

  // 회원 탈퇴 - 성공 시 로그아웃 처리
  deleteAccountAction: async ({ dispatch }) => {
    const response = await requestDeleteMe();
    dispatch("logoutAction");
    return response;
  }
};

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions
};
