import { requestLogin, requestRegister, requestUserInfo } from '../common/api/accountAPI'
import { getToken, setToken, logout } from '../common/lib/axios'

const state = {
  token: getToken(),
  // 로그인한 유저 정보 - { id, userId, name, department, position }
  user: null
}

const getters = {
  getToken: state => state.token,
  getUser: state => state.user,
  // 토큰과 유저 정보를 모두 확보한 상태에서만 로그인으로 간주한다.
  isLoggedIn: state => Boolean(state.token && state.user)
}

const mutations = {
  setToken: (state, token) => {
    state.token = token
    // 토큰은 로컬 스토리지에서 관리한다. (공용 axios 요청 인터셉터가 참조)
    setToken(token)
  },
  setUser: (state, user) => {
    state.user = user
  }
}

const actions = {
  /**
   * 로그인 후 토큰을 저장하고 이어서 본인 정보를 조회한다.
   */
  loginAction: async ({ commit, dispatch }, loginData) => {
    const response = await requestLogin(loginData)
    commit('setToken', response.data.accessToken)
    await dispatch('fetchUserInfo')
  },

  registerAction: async (context, registerData) => {
    await requestRegister(registerData)
  },

  /**
   * 페이지 진입 시 토큰이 있으면 호출한다.
   * 조회에 실패하면(토큰 만료/위조 등) 공용 axios 인터셉터가 로그아웃까지 처리한다.
   */
  fetchUserInfo: async ({ commit }) => {
    const response = await requestUserInfo()
    commit('setUser', response.data)
    return response.data
  },

  /**
   * 로컬 스토리지의 토큰을 삭제하고 홈 메뉴로 페이지를 리프레시한다.
   */
  logoutAction: ({ commit }) => {
    commit('setToken', null)
    commit('setUser', null)
    logout()
  }
}

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions
}
