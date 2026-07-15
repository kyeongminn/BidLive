/**
 * 메뉴 목록 및 활성화 메뉴 정보
 */

import menuData from "../views/main/menu.json";

const state = {
  activeMenu: "home",
  menus: menuData
};

const getters = {
  // 메뉴 객체 가져오기
  getMenus: state => {
    return state.menus;
  },
  // 현재 활성화된 메뉴 키 가져오기
  getActiveMenu: state => {
    return state.activeMenu;
  },
  // 로그인 여부에 따라 노출되어야 하는 메뉴 목록 구성
  // 비로그인 : 홈만 표시 / 로그인 : 홈, 지난 회의 이력, 로그아웃 표시
  getVisibleMenuItems: (state, getters, rootState, rootGetters) => {
    const isLoggedIn = rootGetters["accountStore/isLoggedIn"];
    const items = Object.keys(state.menus)
      .filter(key => key !== "history" || isLoggedIn)
      .map(key => ({
        key,
        icon: state.menus[key].icon,
        title: state.menus[key].name
      }));
    if (isLoggedIn) {
      items.push({ key: "logout", icon: null, title: "로그아웃" });
    }
    return items;
  }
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
