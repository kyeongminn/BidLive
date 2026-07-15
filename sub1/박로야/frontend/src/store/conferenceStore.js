/**
 * 헤더의 검색어를 홈 > 방 목록 화면과 공유하기 위한 스토어.
 */

const state = {
  searchKeyword: ""
};

const getters = {
  getSearchKeyword: state => {
    return state.searchKeyword;
  }
};

const mutations = {
  setSearchKeyword: (state, keyword) => {
    state.searchKeyword = keyword;
  }
};

export default {
  namespaced: true,
  state,
  getters,
  mutations
};
