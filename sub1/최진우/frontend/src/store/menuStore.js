/**
 * 메뉴 목록 및 활성화 메뉴 정보
 *
 * 비로그인 상태에서는 인증이 필요한 메뉴(지난 회의 이력, 로그아웃)를 숨긴다.
 */

import menuData from "../views/main/menu.json";

const state = {
  activeMenu: "home",
  menus: menuData
};

const getters = {
  // 현재 로그인 상태에서 노출할 메뉴 객체 가져오기
  getMenus: (state, getters, rootState, rootGetters) => {
    if (rootGetters["accountStore/isLoggedIn"]) {
      return state.menus;
    }
    return Object.keys(state.menus)
      .filter(key => !state.menus[key].requiresAuth)
      .reduce((visible, key) => {
        visible[key] = state.menus[key];
        return visible;
      }, {});
  },
  // Active된 메뉴 인덱스 가져오기 (노출 중인 메뉴 기준)
  getActiveMenuIndex: (state, getters) => {
    const keys = Object.keys(getters.getMenus);
    return keys.findIndex(item => item === state.activeMenu);
  },
  getActiveMenuName: state => state.activeMenu
};

const mutations = {
  setMenuActiveMenuName: (state, menuName) => {
    state.activeMenu = menuName;
  }
};

export default {
  namespaced: true,
  state,
  getters,
  mutations
};
