import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './app/router'
import { useAuthStore } from './stores/auth'
import './app/styles/main.css'

// Access Token은 메모리에만 있다(S15P11A704-223). 새로고침하면 사라지므로 **부팅 때 한 번**
// Refresh 쿠키로 세션을 되살린다. 마운트 전에 끝내야 라우터 가드가 비로그인으로 오판하지 않는다
// — 온보딩 게이트가 걸린 화면을 새로고침할 때마다 로그인으로 튕기게 된다.
const app = createApp(App).use(createPinia())

const auth = useAuthStore()
auth.registerAuthFailureHandler()

void auth.restoreSession().finally(() => {
  app.use(router).mount('#app')
})
