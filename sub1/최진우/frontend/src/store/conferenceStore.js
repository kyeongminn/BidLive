/**
 * 홈 > 방 목록 조회 상태 (전체 조회 / 검색 / 정렬)
 *
 * 검색어는 헤더의 검색 필드에서, 정렬 조건은 홈 화면에서 변경되므로 스토어에서 함께 관리한다.
 */

import { requestConferences } from '../common/api/conferenceAPI'

const state = {
  conferences: [],
  totalCount: 0,
  keyword: '',
  sort: 'latest',
  loading: false
}

const getters = {
  getConferences: state => state.conferences,
  getTotalCount: state => state.totalCount,
  getKeyword: state => state.keyword,
  getSort: state => state.sort,
  isLoading: state => state.loading
}

const mutations = {
  setConferences: (state, { conferences, totalCount }) => {
    state.conferences = conferences
    state.totalCount = totalCount
  },
  setKeyword: (state, keyword) => {
    state.keyword = keyword
  },
  setSort: (state, sort) => {
    state.sort = sort
  },
  setLoading: (state, loading) => {
    state.loading = loading
  }
}

const actions = {
  fetchConferences: async ({ commit, state }) => {
    commit('setLoading', true)
    try {
      const response = await requestConferences({
        keyword: state.keyword || undefined,
        sort: state.sort,
        // size=0 이면 페이징 없이 전체 조회
        size: 0
      })
      commit('setConferences', {
        conferences: response.data.conferences || [],
        totalCount: response.data.totalCount || 0
      })
    } finally {
      commit('setLoading', false)
    }
  }
}

export default {
  namespaced: true,
  state,
  getters,
  mutations,
  actions
}
