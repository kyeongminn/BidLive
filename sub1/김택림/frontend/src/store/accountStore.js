import { requestLogin } from "../common/api/accountAPI";
import { requestMe } from "../common/api/userAPI"
import { axios } from "../common/lib/axios";

const state = {
  token: null,
  user: null
};

const getters = {
  getToken: state => {
    return state.token;
  },
  getUser: state => {
    return state.user;
  },
  isAuthenticated: state => {
    return Boolean(state.token)
  }
};

const mutations = {
  setToken: (state, token) => {
    state.token = token;
    // localStorage에도 저장하여 새로고침 후에도 유지
    if (token) {
      localStorage.setItem('accessToken', token);
    } else {
      localStorage.removeItem('accessToken');
    }
  },
  setUser(state, user) {
    state.user = user
  }
};

const actions = {
  async restoreToken({ commit, dispatch }) {
    const accessToken = localStorage.getItem("accessToken");

    if (!accessToken) {
      return false;
    }

    commit("setToken", accessToken);
    axios.defaults.headers.Authorization = 'Bearer ' + accessToken;
  
    try {
      await dispatch('fetchMeAction')
      return true
    } catch {
      await dispatch('logoutAction')
      return false
    }
  },
  loginAction: async ({ commit, dispatch }, loginData) => {
    const response = await requestLogin(loginData);
    const accessToken = response.data.accessToken;
    commit("setToken", accessToken);
    // axios 헤더에 토큰 설정
    if (accessToken) {
      axios.defaults.headers.Authorization = 'Bearer ' + accessToken;
      await dispatch('fetchMeAction')
      return response
    }
  },
  fetchMeAction: async ({ commit }) => {
    const response = await requestMe();

    commit('setUser', response.data);

    return response.data

  },
  logoutAction({ commit }) {
    commit("setToken", null);
    commit("setUser", null);

    delete axios.defaults.headers.Authorization
  }
};

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions
};
