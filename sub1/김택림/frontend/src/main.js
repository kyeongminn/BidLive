// 기본 플러그인 Import
import { createApp, h } from 'vue'
import ElementPlus from 'element-plus'
import store from './store'
import App from './App.vue'
import { VueAxios, axios, setupAxiosInterceptors } from './common/lib/axios'
import router from './common/lib/vue-router'

import 'element-plus/dist/index.css'

const bootstrap = async () => {
  setupAxiosInterceptors(store, router)

  // 저장된 토큰을 복구하고 사용자 정보 조회가 끝난 뒤 화면을 표시합니다.
  await store.dispatch('accountStore/restoreToken')

  const app = createApp({
    render: () => h(App)
  })

  app.use(VueAxios, axios)
  app.use(store)
  app.use(router)
  app.use(ElementPlus)

  app.mount('#app')
}

bootstrap()
