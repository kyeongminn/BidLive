import { createApp, h } from 'vue'
import ElementPlus from 'element-plus'
import store from './store'
import App from './App.vue'
import { VueAxios, axios } from './common/lib/axios'
import router from './common/lib/vue-router'

import 'element-plus/dist/index.css'

const app = createApp({ render: () => h(App) })
app.use(VueAxios, axios)
app.use(store)
app.use(router)
app.use(ElementPlus)

window.addEventListener('auth:logout', async event => {
  await store.dispatch('accountStore/logout')
  if (event.detail?.redirect) {
    await router.replace({ name: 'home' })
  }
})

store.dispatch('accountStore/initialize').finally(() => app.mount('#app'))
