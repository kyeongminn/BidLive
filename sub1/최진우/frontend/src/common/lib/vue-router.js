import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/home/home'
import ConferencesDetail from '@/views/conferences/conference-detail'
import History from '@/views/history/history'
import fullMenu from '@/views/main/menu.json'
import store from '@/store'

function makeRoutesFromMenu () {
  let routes = Object.keys(fullMenu).map((key) => {
    if (key === 'home') {
      return { path: fullMenu[key].path, name: key, component: Home, meta: { requiresAuth: false } }
    } else if (key === 'history') {
      return { path: fullMenu[key].path, name: key, component: History, meta: { requiresAuth: true } }
    } else { // menu.json 에 들어있는 로그아웃 메뉴
      return null
    }
  })
  // 로그아웃 파싱한 부분 제거
  routes = routes.filter(item => item)
  // menu 자체에는 나오지 않는 페이지 라우터에 추가(방 상세보기)
  routes.push({
    path: '/conferences/:conferenceId',
    name: 'conference-detail',
    component: ConferencesDetail,
    meta: { requiresAuth: true }
  })
  return routes
}

const routes = makeRoutesFromMenu()

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 인증이 필요한 페이지는 비로그인 상태에서 홈으로 되돌린다.
router.beforeEach((to) => {
  if (to.meta.requiresAuth && !store.getters['accountStore/isLoggedIn']) {
    return { name: 'home' }
  }
  return true
})

export default router
