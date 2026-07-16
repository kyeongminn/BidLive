import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/home/home.vue'
import ConferenceDetail from '@/views/conferences/conference-detail.vue'
import History from '@/views/history/history.vue'
import store from '@/store'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: Home },
    { path: '/history', name: 'history', component: History, meta: { requiresAuth: true } },
    { path: '/conferences/:conferenceId', name: 'conference-detail', component: ConferenceDetail },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach(to => {
  if (to.meta.requiresAuth && !store.getters['accountStore/isAuthenticated']) return { name: 'home' }
})

export default router
