// 기본 플러그인 Import
import { createApp, h } from 'vue'
import ElementPlus from 'element-plus'
import store from './store'
import App from './App.vue'
import { VueAxios, axios, getToken } from './common/lib/axios'
import router from './common/lib/vue-router'

import 'element-plus/dist/index.css'

/**
 * 페이지 진입 시 토큰이 존재하면 해당 토큰으로 유저 정보를 받아온다.
 * 실패하면(만료/위조 등) 공용 axios 인터셉터가 메시지 팝업과 로그아웃까지 처리한다.
 * 라우터 가드가 로그인 여부를 참조하므로 마운트 전에 조회를 끝낸다.
 */
const bootstrap = async () => {
  if (!getToken()) return
  try {
    await store.dispatch('accountStore/fetchUserInfo')
  } catch (e) {
    // 인터셉터에서 처리되지 않은 오류는 비로그인 상태로 두고 진행한다.
    store.commit('accountStore/setUser', null)
  }
}

bootstrap().then(() => {
  const app = createApp({
    render: () => h(App)
  })
  app.use(VueAxios, axios)
  app.use(store)
  app.use(router)
  // ElementPlus를 app.use()로 등록하면 모든 컴포넌트와 플러그인이 자동으로 등록됩니다.
  app.use(ElementPlus, {
    // options
  })

  app.mount('#app')
})
