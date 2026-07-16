import { requestLogin, requestMe } from '../common/api/accountAPI'
import { TOKEN_KEY } from '../common/lib/axios'

const state = {
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  initialized: false
}

const getters = {
  getToken: state => state.token,
  getUser: state => state.user,
  isAuthenticated: state => Boolean(state.token && state.user),
  isInitialized: state => state.initialized
}

const mutations = {
  setToken(state, token) {
    state.token = token || null
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  },
  setUser(state, user) { state.user = user },
  setInitialized(state, value) { state.initialized = value }
}

const actions = {
  async initialize({ state, commit, dispatch }) {
    if (!state.token) {
      commit('setInitialized', true)
      return
    }
    try {
      await dispatch('fetchMe')
    } catch {
      commit('setToken', null)
      commit('setUser', null)
    } finally {
      commit('setInitialized', true)
    }
  },
  async fetchMe({ commit }) {
    const { data } = await requestMe()
    commit('setUser', data)
    return data
  },
  async loginAction({ commit, dispatch }, loginData) {
    const { data } = await requestLogin(loginData)
    commit('setToken', data.accessToken)
    await dispatch('fetchMe')
    return data
  },
  logout({ commit }) {
    commit('setToken', null)
    commit('setUser', null)
  }
}

export default { namespaced: true, state, getters, mutations, actions }
